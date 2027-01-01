<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Files\Folder;
use OCP\Files\IRootFolder;

/**
 * Answers search requests for one user.
 *
 * All words must match (AND). A word also matches longer stems that start
 * with it, so results appear while typing. Files of other users count only
 * if this user can open them (shares).
 */
class SearchService {

	/** Non-owned candidates checked for access per request. */

	/** Candidates considered at all. */
	private const MAX_CANDIDATES = 5000;
	private const MAX_RECENT = 2000;
	private const AROUND = 300;   // entries before and after the one a list is shown around (1.3.3.11)
	private const MAX_SONGS = 100000;   // entries looked at to list albums or the songs of one album   // entries listed without a search term

	public const TYPES = ['folder', 'names', 'unread', 'ocr', 'pinned', 'clip', 'pdf', 'office', 'text', 'code', 'media', 'image', 'video', 'audio', 'mail', 'other'];

	public function __construct(
		private IndexStore $store,
		private Tokenizer $tokenizer,
		private TextExtractor $extractor,
		private IRootFolder $root,
		private ExcludeService $excludes,
		private PinService $pins,
		?OnlineCovers $covers = null,
		?SharedAccess $access = null,
	) {
		$this->covers = $covers;
		$this->access = $access ?? new SharedAccess($root, \OCP\Server::get(\OCP\IDBConnection::class));
	}

	/** Other people's files the user sees (1.1.1.123). */
	private SharedAccess $access;
	/** @var array<int,string> file id => path in the user's files, for other people's files */
	private array $visiblePaths = [];
	private string $visibleFor = '';

	/** The paths above belong to one user. */
	private function visibleFor(string $uid): void {
		if ($this->visibleFor !== $uid) {
			$this->visibleFor = $uid;
			$this->visiblePaths = [];
		}
	}

	/**
	 * Only the user's own entries and other people's files the user can reach (1.1.1.123).
	 * @param array<int,int> $scores
	 * @return array<int,int>
	 */
	private function visibleOnly(string $uid, array $scores): array {
		$this->visibleFor($uid);
		$foreign = [];
		foreach (array_chunk(array_keys($scores), 1000) as $chunk) {
			foreach ($this->store->ownersOf($chunk) as $fid => $owner) {
				if ($owner !== $uid) {
					$foreign[] = $fid;
				}
			}
		}
		if ($foreign === []) {
			return $scores;
		}
		$this->visiblePaths += $this->access->map($uid, $foreign);
		foreach ($foreign as $fid) {
			if (!isset($this->visiblePaths[$fid])) {
				unset($scores[$fid]);
			}
		}
		return $scores;
	}

	/** Covers from the internet (1.1.1.8): only for a user who switched them on. */
	private ?OnlineCovers $covers = null;
	private bool $coversOn = false;

	/** @var array<int, true> the searching user's pinned entries (filter "pinned", mark in the list) */
	private array $pinned = [];
	/** filter "Pinned" chosen: pinned entries first (1.1.0.29) */
	private bool $pinFirst = false;

	/**
	 * Word variants of the search (1.2.6.3, Jo: "Fundus to do" should also find "Fundus todo"): words next
	 * to each other written together, and a word split in two. Each: ['words' => string[], 'phrase' => ?string].
	 * @var array<int, array{words: string[], phrase: ?string}>
	 */
	private array $variants = [];

	/** @var string[] the typed words in order, small words like "to" included (nearSet, 1.2.6.5) */
	private array $typed = [];

	/**
	 * @param array{q?:string,type?:string,folder?:string,tag?:string,from?:string,to?:string,sort?:string,offset?:int,limit?:int} $p
	 * @return array{total:int,offset:int,limit:int,words:string[],marks:string[],hits:array}
	 */
	/**
	 * Where the last search spent its time (ms per step) and how much it handled – sent along to
	 * the app (Server-Timing), which shows it when the hit count is tapped.
	 *
	 * @var array<string, int|float>
	 */
	public array $timing = [];

	private float $lapAt = 0.0;

	/** Closes the current step: its time is added under $name. */
	private function lap(string $name): void {
		$now = microtime(true);
		$this->timing[$name] = ($this->timing[$name] ?? 0) + round(($now - $this->lapAt) * 1000);
		$this->lapAt = $now;
	}

	public function search(string $uid, array $p): array {
		// Google-like input (1.1.1.99, QueryParser): filter parts in the search field take the place
		// of the same filter in the menu; OR, -, brackets, AROUND, field: and ranges make alternatives
		$parsed = (new QueryParser())->parse(trim((string)($p['q'] ?? '')));
		[$p, $note] = $this->applyOverrides($p, $parsed['overrides']);
		$p['q'] = $parsed['rest'];
		$this->adv = $parsed['advanced'] ? $parsed['branches'] : null;
		$this->advSets = [];
		$this->atomSets = [];
		$this->ocrSet = null;
		$this->unseenSet = null;
		$this->ocrUid = $uid;
		$r = $this->run($uid, $p, $this->allKeys === null);
		if ($note !== []) {
			$r['override'] = $note;
		}
		return $r;
	}

	/**
	 * Which of these entries are in the list this question makes (1.3.5.16)? For the selection in the app: only what is in the
	 * list on screen may stay chosen (rule 3 in src/js/app/15-select.js), and the app has only a part of a long list.
	 * Always worked out anew, never out of the order kept (orderTake): that may be older than the change just made.
	 * A list cut off after its first entries: an entry not among them is asked for as the cursor ("near"), which brings the part
	 * around it – its neighbours are answered with it. After LOOKS of those the rest counts as not in the list: too few chosen is
	 * harmless, one too many could be deleted unseen.
	 *
	 * @param string[] $keys 'f:' file id, 'a:' album, as in place()
	 * @return string[] those in the list
	 */
	public function inList(string $uid, array $p, array $keys): array {
		foreach (['at', 'after', 'before', 'near', 'lead'] as $k) {
			unset($p[$k]);
		}
		$open = array_fill_keys($keys, true);
		$in = [];
		$this->allKeys = [];
		try {
			for ($i = 0, $near = 0; $i <= self::LOOKS && $open !== []; $i++) {   // commits: a search writes only when a file is gone
				$r = $this->search($uid, ['near' => $near, 'offset' => 0, 'limit' => 1] + $p);
				$found = array_intersect_key($open, $this->allKeys);
				$in += $found;
				$open = array_diff_key($open, $found);
				if ($near > 0) {
					unset($open['f:' . $near]);   // asked for by itself and not there
				}
				if (empty($r['more'])) {
					break;
				}
				$near = 0;
				foreach (array_keys($open) as $k) {
					if (str_starts_with((string)$k, 'f:')) {
						$near = (int)substr((string)$k, 2);
						break;
					}
				}
				if ($near === 0) {
					break;
				}
			}
		} finally {
			$this->allKeys = null;
		}
		return array_map('strval', array_keys($in));
	}
	private const LOOKS = 10;
	/** @var array<string,bool>|null filled with the keys of the whole list while inList() asks */
	private ?array $allKeys = null;
	private function noteKeys(array $hits): void {
		if ($this->allKeys !== null) {
			$this->allKeys = array_fill_keys(array_map([self::class, 'keyOf'], $hits), true);
		}
	}
	private static function keyOf(array $h): string {
		return $h['type'] === 'album' && isset($h['album']['key']) ? 'a:' . $h['album']['key'] : 'f:' . $h['fileId'];
	}

	/** @var array<int,bool>|null files that went through text recognition (filter "OCR", 1.1.1.106) */
	private ?array $ocrSet = null;
	/** @var array<int,bool>|null the user's unread mails (fileId => true), asked once per search */
	private ?array $unseenSet = null;

	/** The user's mails not yet read (1.1.8.23): "Not read" together with "E-mail" means these. */
	private function unseenMails(): array {
		if ($this->unseenSet === null) {
			$this->unseenSet = [];
			try {
				$this->unseenSet = \OCP\Server::get(MailService::class)->unseenIds($this->ocrUid);
			} catch (\Throwable $e) {
			}
		}
		return $this->unseenSet;
	}

	private function ocrIds(): array {
		if ($this->ocrSet === null) {
			$this->ocrSet = [];
			try {
				$this->ocrSet = \OCP\Server::get(OcrService::class)->doneOrFailed($this->ocrUid);
			} catch (\Throwable $e) {
			}
		}
		return $this->ocrSet;
	}

	private string $ocrUid = '';

	/** When the hit's PDF was recognised last (0: never) – for "Recently recognised". */
	private function ocrTime(array $h): int {
		return (int)($this->ocrIds()[(int)($h['fileId'] ?? 0)] ?? 0);
	}

	/** @var list<list<array{not:bool, a:array}>>|null alternatives of the advanced input (QueryParser) */
	private ?array $adv = null;
	/** @var array<int, array<int,int>|null> candidates per alternative */
	private array $advSets = [];
	/** @var array<string, array<int,int>|null> files per word or pattern (null: no restriction) */
	private array $atomSets = [];

	/**
	 * ext:, typ:, ordner:, after:, before: from the search field instead of the filter menu's kind,
	 * folder and period; the rest of the filter stays (tag, favourites, sorting, music fields).
	 * @return array{0:array, 1:array} the request changed, and what was taken (shown above the list)
	 */
	private function applyOverrides(array $p, array $o): array {
		$note = [];
		if (!empty($o['kinds']) || !empty($o['ext'])) {
			// the conditions of the filter stay ("names", "unread", "pinned"), its kind goes
			$keep = array_values(array_intersect(self::typeList((string)($p['type'] ?? '')), ['names', 'unread', 'ocr', 'pinned']));
			$kinds = array_values(array_unique($o['kinds'] ?? []));
			$p['type'] = implode(',', array_merge($kinds, $keep));
			$p['ext'] = array_values(array_unique($o['ext'] ?? []));
			// music with its fields only stays when music is what was typed
			if (!in_array('audio', $kinds, true)) {
				unset($p['afield'], $p['album']);
			}
			$note['type'] = array_merge($kinds, array_map(fn ($x) => '.' . $x, $p['ext']));
		}
		// typ:ocr (1.1.1.107): the same as the filter "OCR", added to what the filter chose
		if (!empty($o['conds'])) {
			$list = self::typeList((string)($p['type'] ?? ''));
			foreach ($o['conds'] as $c) {
				if (!in_array($c, $list, true)) {
					$list[] = $c;
				}
			}
			$p['type'] = implode(',', $list);
			$note['type'] = array_merge($note['type'] ?? [], array_map('strtoupper', $o['conds']));
		}
		if (isset($o['folder'])) {
			$p['folder'] = $o['folder'] === '/' ? '' : $o['folder'];
			$p['children'] = '';
			$note['folder'] = $o['folder'];
		}
		foreach (['from', 'to'] as $k) {
			if (isset($o[$k])) {
				$p[$k] = $o[$k];
				$note[$k] = $o[$k];
			}
		}
		// document type and sender (1.2.6.37): conditions, kept apart from the filter
		$p['doctypes'] = array_values(array_unique($o['doctypes'] ?? []));
		$p['sender'] = (string)($o['sender'] ?? '');
		// ablage: in the search (1.2.7.1), else the browsing view's node ("#12", 1.2.7.12) with "only what lies
		// in it itself" when nothing is searched
		$fromView = (string)($p['binder'] ?? '');
		$p['binder'] = (string)($o['binder'] ?? '') !== '' ? (string)$o['binder'] : $fromView;
		$p['loose'] = ($o['binder'] ?? '') === '' && $fromView !== '' && !empty($p['loose']);
		return [$p, $note];
	}

	/** Mails may be deleted from the list (per search, read once). */
	private ?bool $mailDel = null;
	/** Kinds left out of the list (hiddenList), still counted in the filter. */
	private array $hidden = [];

	/** @var \Closure|null the private area (1.2.7.86): fn(path, fileId) – true leaves the file out (locked) */
	private ?\Closure $privHide = null;
	/** @var \Closure|null … or marks it on its card (unlocked) */
	private ?\Closure $privMark = null;

	/** Locked, open, or in the binder "Private": other entries, another order kept (orderKey). */
	private string $privState = '';

	/** The private area's checks for this user, once per search. */
	private function privacyFor(string $uid, array $p): void {
		$this->privState = '';
		$this->privHide = null;
		$this->privMark = null;
		try {
			$pv = \OCP\Server::get(PrivacyService::class);
			$folder = '/' . trim((string)($p['folder'] ?? ''), '/');
			// (the whole filing searched: "Private" is one of its binders while it is open, 1.3.6.24)
			$inside = $pv->on($uid) && ((($p['binder'] ?? '') === BinderService::REF_ALL && !$pv->hides($uid)) || (trim((string)($p['binder'] ?? '')) !== '' && \OCP\Server::get(PrivateBinder::class)->find($uid, (string)$p['binder']) !== null)
				|| ($folder !== '/' && $pv->inFolders($uid, $folder)));   // its own folder asked for by name
			$this->privHide = $pv->hider($uid, $inside);
			$this->privState = ($pv->hides($uid) ? 'locked' : 'open') . ($inside ? ' inside' : '');
			$this->privMark = $pv->marker($uid);
		} catch (\Throwable $e) {
			// no private area then
		}
	}

	private function run(string $uid, array $p, bool $useOrder = true): array {
		$asGiven = $p;
		$this->mailDel = null;
		$this->privacyFor($uid, $p);
		$this->timing = [];
		$favRev = PinService::rev();   // before the favourites are read (PinService::rev)
		$this->pinned = $this->pins->of($uid);
		$this->lapAt = microtime(true);
		// "Pinned" in the filter (1.1.0.29): the pinned entries first, then all others – each in the
		// chosen order; it no longer limits the list to pinned entries
		$kindsAsked = self::typeList((string)($p['type'] ?? ''));
		// "Favorites only" below "Favorites" (1.1.1.63, Jo): then "pinned" stays a condition of the list
		// (IndexStore::recentDocs, matches) – only favourites, in the chosen order
		$favOnly = in_array('pinned', $kindsAsked, true) && ($p['fav'] ?? '') === 'only';
		$this->pinFirst = !$favOnly && in_array('pinned', $kindsAsked, true) && $this->pinned !== [];
		$this->hidden = self::hiddenList((string)($p['type'] ?? ''));
		if (!$favOnly) {
			$p['type'] = implode(',', array_merge(array_diff($kindsAsked, ['pinned']), array_map(fn ($k) => '-' . $k, $this->hidden)));
		}
		$this->coversOn = $this->covers !== null && $this->covers->enabled($uid);
		$q = trim((string)($p['q'] ?? ''));
		$limit = max(1, min(100, (int)($p['limit'] ?? 30)));
		$offset = max(0, (int)($p['offset'] ?? 0));
		$sort = in_array($p['sort'] ?? '', ['score', 'date', 'date_asc', 'name', 'name_desc', 'smart', 'ocr'], true) ? $p['sort'] : 'score';
		// "Recently recognised" (1.1.2.81): only with the filter "OCR" on, else newest first
		if ($sort === 'ocr' && !in_array('ocr', self::typeList((string)($p['type'] ?? '')), true)) {
			$sort = 'date';
		}
		// "smart" (1.1.2.8, removed again in 1.1.2.9): a filter saved then means newest first
		if ($sort === 'smart') {
			$sort = 'date';
		}
		$capped = false;
		// a known entry as the cursor (1.3.3.11, Jo): the document open in the app, or the last one loaded. When the
		// list, cut off after its first entries, does not reach it, it is the part around it instead ($around: so)
		$near = max(0, (int)($p['near'] ?? 0));
		$around = false;
		$atEnd = false;   // … and that part reaches the end of the list
		$partOf = 0;   // the list's own number when only a part of it is given (then "total" is the part's)
		$cut = function (array $sorted, int $max) use ($near, &$around, &$partOf, &$atEnd): array {
			$at = $near > 0 && isset($sorted[$near]) ? (int)array_search($near, array_keys($sorted), true) : 0;
			$around = $at >= $max - self::AROUND;   // also near its end: the list goes on from there
			if ($around) {
				$partOf = $max;
				$atEnd = $at + self::AROUND >= count($sorted);
				return array_slice($sorted, $at - self::AROUND, 2 * self::AROUND, true);
			}
			return array_slice($sorted, 0, $max, true);
		};
		// music (1.1.0.73): "Artist" and "Album" list albums; an album opened like a folder shows its songs
		$music = in_array('audio', $kindsAsked, true);
		$albumKey = $music ? trim((string)($p['album'] ?? '')) : '';
		$afield = $music ? (string)($p['afield'] ?? '') : '';
		$albumList = $albumKey === '' && in_array($afield, ['artist', 'album'], true);

		// More of a list asked for before: its order is remembered, only the part wanted is looked at (orderTake)
		$ordKey = !$albumList && $albumKey === '' && $afield === '' && empty($p['children']) ? $this->orderKey($uid, $p, $sort) : '';
		$ord = $ordKey !== '' && $useOrder ? $this->orderTake($ordKey, $p, $limit) : null;

		// Text in quotes is a phrase: these words, in this order, next to each other.
		$phrases = [];
		$rest = preg_replace_callback('/["„“”«»]([^"„“”«»]*)["„“”«»]?/u', function ($m) use (&$phrases) {
			if (preg_match('/[\p{L}\p{N}]/u', $m[1])) {
				$phrases[] = trim($m[1]);
			}
			return ' ';
		}, $q) ?? $q;

		// Terms with * or ? are wildcard patterns, everything else goes through the word index.
		$plain = [];
		$patterns = [];
		foreach (preg_split('/\s+/u', $rest, -1, PREG_SPLIT_NO_EMPTY) as $t) {
			$t = trim($t, "\"'");
			$compound = self::compoundTerm($t);
			if ($compound !== null) {
				// "1_2_6_6", "v1.2.6.6", "IMG_1234" (1.2.6.7, Jo: "1_2_6_6" found nothing, "v1_2_6_6" thousands):
				// exactly this sequence, as a phrase – single digits are no index words
				$phrases[] = $compound;
			} elseif (strpbrk($t, '*?') === false) {
				$plain[] = $t;
			} elseif (preg_match('/[^*?]/u', $t)) {   // "*" alone means "anything" – no condition
				$patterns[] = mb_strtolower($t, 'UTF-8');
			}
		}
		$patterns = array_values(array_unique($patterns));
		$phrases = array_values(array_unique($phrases));
		$words = array_values(array_unique($this->tokenizer->words(implode(' ', $plain))));
		$this->variants = ($this->adv === null && $patterns === [] && $phrases === [] && $words !== [])
			? $this->wordVariants($plain, $words) : [];
		$scores = [];
		// document type and sender (1.2.6.37): art:rechnung, von:apple – and a type named among the words
		$askTypes = (array)($p['doctypes'] ?? []);
		$askSender = trim((string)($p['sender'] ?? ''));
		$typeWords = $this->adv === null ? DocTypes::typeWords($plain) : [];
		$asked = $askTypes !== [] || $askSender !== '';
		// a filing binder or the inbox (1.2.7.1): its entries
		$inBinder = null;
		$filingOld = false;   // from before the last change of the filing: the app asks again (1.3.5.5)
		if (trim((string)($p['binder'] ?? '')) !== '') {
			try {
				$filing = \OCP\Server::get(BinderService::class);
				$inBinder = $filing->docsIn($uid, (string)$p['binder'], !empty($p['loose']), true) ?? [];
				$filingOld = $filing->wasOld();
			} catch (\Throwable $e) {
				$inBinder = [];
			}
		}
		if ($ord !== null) {
			$scores = $ord['scores'];
		} elseif ($inBinder !== null && $this->adv === null && $words === [] && $patterns === [] && $phrases === [] && !$asked) {
			// only the binder: its entries, newest first
			$scores = $this->store->mtimesOf(array_keys($inBinder));   // the dates alone: a binder may hold hundreds of thousands (1.3.5.7)
			arsort($scores);
			if (count($scores) > self::MAX_RECENT) {
				$capped = true;
				$scores = $cut($scores, self::MAX_RECENT);
			}
			if ($sort === 'score') {
				$sort = 'date';
			}
		} elseif ($asked && $this->adv === null && $words === [] && $patterns === [] && $phrases === []) {
			// only the condition: its entries, newest first
			$scores = $this->store->classIds($askTypes, $askSender, $near > 0 ? self::MAX_SONGS : self::MAX_RECENT + 1);
			if (count($scores) > self::MAX_RECENT) {
				$capped = true;
				$scores = $cut($scores, self::MAX_RECENT);
			}
			if ($sort === 'score') {
				$sort = 'date';
			}
		} elseif ($albumKey !== '' && $words === [] && $patterns === [] && $phrases === []) {
			// an album opened (1.1.0.74): the files with its name's words, from the word index – not
			// the newest entries, where an older album was missing ("0+ Titel")
			if ($sort === 'score') {
				$sort = 'date';
			}
			$name = explode("\n", $albumKey)[0];
			if ($this->tokenizer->words(str_replace(['*', '?'], ' ', $name)) === []) {
				// a name without words to look up ("#1's", "21", "X"; 1.1.1.30, Jo: 10–20 s): not the
				// text of all files searched for it, but this user's music – the songs of this album
				foreach ($this->store->audioRows($uid) as $row) {
					if (self::albumKeyOf(AudioTags::slots((string)$row['content']), (string)$row['path']) === $albumKey) {
						$scores[(int)$row['file_id']] = 10;
					}
				}
			} else {
				$scores = $this->phraseCandidates($name);
			}
		} elseif ($this->adv !== null) {
			// Nothing in the brackets that means something ("(2)", "(a)", "( )" – Jo 1.2.4.31: Fundus searched
			// endlessly): as such input without brackets – nothing sensible to find
			if (!$this->advMeans()) {
				return ['total' => 0, 'offset' => $offset, 'limit' => $limit, 'words' => [], 'marks' => [], 'hits' => []];
			}
			if ($sort === 'score' && $words === [] && $patterns === [] && $phrases === []) {
				$sort = 'date';
			}
			$scores = $this->advScores($uid, $p, $sort, $capped);
		} elseif ($words === [] && $patterns === [] && $phrases === []) {
			if ($q !== '' && preg_match('/[^*?\s]/u', $q)) {
				// Only stopwords or single characters typed: nothing sensible to find.
				return ['total' => 0, 'offset' => $offset, 'limit' => $limit, 'words' => [], 'marks' => [], 'hits' => []];
			}
			if ($sort === 'score') {
				$sort = 'date';
			}
			// Without words: the first 2 000 entries in the chosen order straight from the database
			// (so "oldest first" really starts with the oldest, "Z–A" with Z …).
			// One more than shown tells whether there are more ("2 000+").
			// children: the app opened a folder – show what is IN it, like a file browser.
			if (!empty($p['children']) && trim((string)($p['folder'] ?? ''), '/') !== '') {
				return $this->browse($uid, $p, $sort, $offset, $limit);
			}
			// all albums need all songs, not only the newest 2 000
			$all = $albumList;
			$recent = $this->store->recentDocs($uid, $all ? self::MAX_SONGS : self::MAX_RECENT + 1, (string)($p['type'] ?? ''), $sort,
				(string)($p['folder'] ?? ''), $this->day((string)($p['from'] ?? ''), false), $this->day((string)($p['to'] ?? ''), true),
				false, array_keys($this->pinned), (array)($p['ext'] ?? []), $this->access->areas($uid, (string)($p['folder'] ?? '')));
			$this->lap('list');
			if (!$all && count($recent) > self::MAX_RECENT) {
				$capped = true;
				$recent = array_slice($recent, 0, self::MAX_RECENT, true);
				$at = $near > 0 ? array_search($near, array_keys($recent), true) : 0;
				if ($at === false || $at >= self::MAX_RECENT - self::AROUND) {   // beyond it, or near its end: the list goes on from there
					$part = $this->store->docsAround($near, self::AROUND, $uid, (string)($p['type'] ?? ''), $sort,
						(string)($p['folder'] ?? ''), $this->day((string)($p['from'] ?? ''), false), $this->day((string)($p['to'] ?? ''), true),
						array_keys($this->pinned), (array)($p['ext'] ?? []), $this->access->areas($uid, (string)($p['folder'] ?? '')));
					if ($part !== []) {
						$recent = $part;
						$around = true;
						$partOf = self::MAX_RECENT;
						$atEnd = count($part) - (int)array_search($near, array_keys($part), true) < self::AROUND;
					}
				}
			}
			// pinned entries come first – also those older than the newest 2 000 (1.1.0.27)
			if ($this->pinFirst && !$around) {
				$type = (string)($p['type'] ?? '');
				$recent += $this->store->recentDocs($uid, count($this->pinned), $type === '' ? 'pinned' : $type . ',pinned', $sort,
					(string)($p['folder'] ?? ''), $this->day((string)($p['from'] ?? ''), false), $this->day((string)($p['to'] ?? ''), true),
					false, array_keys($this->pinned), [], $this->access->areas($uid, (string)($p['folder'] ?? '')));
			}
			foreach ($recent as $id => $row) {
				$scores[$id] = (int)$row['mtime'];
			}
		} else {
			$scores = $this->candidates($phrases, $patterns, $words);
		}

		// a type named among the words (1.2.6.37, Jo: "Rechnung Apple"): the entries of that type holding the
		// other words count too, even without the type's word in them ("Invoice" for "Rechnung")
		if ($ord === null && $typeWords !== [] && $sort === 'score' && $patterns === [] && $phrases === []) {
			$named = array_merge(...array_values($typeWords));
			$restWords = $this->tokenizer->words(implode(' ', array_diff(array_map(fn ($w) => mb_strtolower($w, 'UTF-8'), $plain), $named)));
			if ($restWords !== []) {
				$more = $this->candidates([], [], $restWords);
				arsort($more);
				$more = array_slice($more, 0, self::MAX_CANDIDATES, true);   // the best of them – enough to find the type's entries
				$cls = $this->store->classesOf(array_keys($more));
				foreach ($more as $id => $sc) {
					// of a type named
					if (isset($cls[$id]) && isset($typeWords[$cls[$id][0]])) {
						$scores[$id] = max($scores[$id] ?? 0, $sc);
					}
				}
			} else {
				// only a type named ("rechnungen"): all its entries, also those without the word – after the ones
				// with it (the word counts)
				foreach ($this->store->classIds(array_keys($typeWords), '', self::MAX_CANDIDATES) as $id => $mt) {
					$scores[$id] ??= 1;
				}
			}
		}
		if ($asked && ($words !== [] || $patterns !== [] || $phrases !== [] || $this->adv !== null)) {
			// art:/von: with words: only entries of that type / from that sender
			$cls = $this->store->classesOf(array_keys($scores));
			$sl = DocTypes::sameName($askSender, true);
			$scores = array_filter($scores, fn ($id) => isset($cls[$id])
				&& ($askTypes === [] || in_array($cls[$id][0], $askTypes, true))
				&& ($sl === '' || str_contains(DocTypes::sameName($cls[$id][1]), $sl)), ARRAY_FILTER_USE_KEY);
		}
		if ($inBinder !== null) {
			$scores = array_intersect_key($scores, $inBinder);   // with words or other conditions: only the binder's
		}
		$this->lap('words');
		$this->timing['n_cand'] = count($scores);
		// "Best match" learns from the user's habits (1.1.9.3, Jo): what is opened often, and what was
		// opened after these words, moves up – at most twice its score, among the hits only
		if ($ord === null && $sort === 'score' && count($words) >= 2 && $scores !== [] && $this->adv === null) {
			// words close to each other in the text rank higher (1.2.6.4, Jo: "fundus todo" first)
			$scores = $this->closeFirst($scores, $words);
			$this->lap('near');
		}
		if ($ord === null && $sort === 'score' && $words !== [] && $scores !== []) {
			try {
				foreach (\OCP\Server::get(LearnService::class)->factors($uid, (string)($p['q'] ?? '')) as $id => $fac) {
					if (isset($scores[$id])) {
						$scores[$id] = (int)round($scores[$id] * $fac);
					}
				}
			} catch (\Throwable $e) {
				// nothing learnt then
			}
			$this->lap('learn');
			// a file tagged with a word searched for comes first (#11, 1.2.4.19)
			$scores = self::tagsFirst($scores, $this->store->taggedOf(array_keys($scores)), $words, $this->tokenizer);
			$this->lap('tags');
			// a type named among the words (1.2.6.37): entries of that type first, from a sender named besides it
			// before them – "Rechnung Apple": Apple's invoices, then other invoices with "Apple", then the rest
			if ($typeWords !== []) {
				$scores = self::typesFirst($scores, $this->store->classesOf(array_keys($scores)), $typeWords, $plain);
				$this->lap('types');
			}
			// all words in a document's subject (1.2.6.45): it counts like its title – "wirtschaftsplan 2024" brings up the
			// Wirtschaftsplan of 2024 before others that only mention both somewhere
			arsort($scores);
			$top = array_slice($scores, 0, 1500, true);
			$subjects = array_filter(array_map(fn ($c) => $c[3] ?? '', $this->store->classesOf(array_keys($top))));
			$scores = self::subjectFirst($scores, $subjects, $words, $this->tokenizer);
			$this->lap('subject');
		}
		arsort($scores);
		// an album's songs and the list of all albums are never cut off
		if (count($scores) > self::MAX_CANDIDATES) {
			// other people's files the user cannot see would push the user's own hits out (1.1.1.123)
			$scores = $this->visibleOnly($uid, $scores);
		}
		if (count($scores) > self::MAX_CANDIDATES && in_array($sort, ['date', 'date_asc'], true) && count($words) + count($patterns) === 1
			&& $phrases === [] && $this->adv === null && $afield === '' && $albumKey === '') {
			// a very common word, by date (1.3.3.16): the newest 5 000, not the 5 000 that match best – those were spread over
			// all the years, so the list by date had gaps nobody could see. And it goes on past them, as a list without a word
			// does. Several words keep the old way: "words close together first" orders the whole set, not a part of it.
			$when = $this->store->mtimesOf(array_keys($scores));
			$dir = $sort === 'date' ? -1 : 1;
			uksort($scores, fn ($a, $b) => $dir * ((($when[$a] ?? 0) <=> ($when[$b] ?? 0)) ?: ($a <=> $b)));
			$capped = true;
			$scores = $cut($scores, self::MAX_CANDIDATES);
		}
		if (count($scores) > self::MAX_CANDIDATES && $albumKey === '' && !($albumList && $words === [] && $patterns === [] && $phrases === [])) {
			$capped = true;
			$one = $near > 0 && isset($scores[$near]) ? [$near => $scores[$near]] : [];
			$scores = array_slice($scores, 0, self::MAX_CANDIDATES, true);
			if ($one !== [] && !isset($scores[$near])) {
				$scores += $one;   // a very common word: the open document belongs to the matches all the same
				$around = true;
			}
		}

		$pAll = $p;
		$pAll['type'] = '';
		// Counts per kind only for real searches (an empty search lists only the newest entries of one kind).
		$counting = $ord === null && ($words !== [] || $patterns !== [] || $phrases !== [] || $this->adv !== null);
		$typeCounts = [];
		$docs = $this->store->docs(array_keys($scores));
		if ($this->adv !== null) {
			$scores = $this->advKeep($scores, $docs, in_array('names', self::typeList((string)($p['type'] ?? '')), true));
		} elseif ($phrases !== []) {
			$scores = $this->keepPhraseHits($scores, $docs, $phrases);
		}
		$this->lap('docs');
		// other people's files: their path in the user's files, all at once (1.1.1.123) – those the
		// user cannot reach are not in the list
		$this->visibleFor($uid);
		$foreign = [];
		foreach ($docs as $fid => $d) {
			if ($d['owner'] !== $uid && !isset($this->visiblePaths[(int)$fid])) {
				$foreign[] = (int)$fid;
			}
		}
		$this->visiblePaths += $this->access->map($uid, $foreign);
		$foreignChecked = 0;
		$hits = [];
		foreach ($scores as $fileId => $score) {
			$d = $docs[$fileId] ?? null;
			if ($d === null) {
				continue;
			}
			// Owner's exclude list – also hides entries recorded before a pattern existed.
			if ($this->excludes->isExcluded((string)$d['owner'], (string)$d['path'])) {
				continue;
			}
			$path = (string)$d['path'];
			$shared = false;
			if ($d['owner'] !== $uid) {
				$rel = $this->visiblePaths[(int)$fileId] ?? null;
				if ($rel === null) {
					continue;
				}
				$foreignChecked++;
				$path = $rel;
				$shared = true;
			}
			// the private area locked (1.2.7.86): not in the list, not counted
			if ($this->privHide !== null && !MailService::isMail((int)$fileId) && ($this->privHide)($path, (int)$fileId)) {
				continue;
			}
			[$type, $thumb] = $this->kindOf($d, $path);
			$terms = $this->adv !== null ? [] : array_merge($words, $patterns);
			$phrasesCheck = $this->adv !== null ? [] : $phrases;
			// Count per kind (for the "Art" list) with all other filters applied …
			if (!$this->passes($pAll, $type, $path, $d, $terms, $phrasesCheck)) {
				continue;
			}
			if ($counting) {
				$typeCounts[''] = ($typeCounts[''] ?? 0) + 1;
				$typeCounts[$type] = ($typeCounts[$type] ?? 0) + 1;
				if ($type === 'image' || $type === 'video') {
					$typeCounts['media'] = ($typeCounts['media'] ?? 0) + 1;
				}
				if ($this->passes(['type' => 'names'] + $pAll, $type, $path, $d, $terms, $phrasesCheck)) {
					$typeCounts['names'] = ($typeCounts['names'] ?? 0) + 1;
				}
				if ($type === 'mail' && isset($this->unseenMails()[(int)$fileId])) {
					$typeCounts['unread'] = ($typeCounts['unread'] ?? 0) + 1;   // mails not read yet (1.1.8.25)
				}
				if (isset($this->pinned[(int)$fileId])) {
					$typeCounts['pinned'] = ($typeCounts['pinned'] ?? 0) + 1;
				}
				if (isset($this->ocrIds()[(int)$fileId])) {
					$typeCounts['ocr'] = ($typeCounts['ocr'] ?? 0) + 1;
				}
			}
			// … then the chosen kind.
			if ((($p['type'] ?? '') !== '' || !empty($p['ext'])) && !$this->passes($p, $type, $path, $d, $terms, $phrasesCheck)) {
				continue;
			}
			if ($this->hidden !== [] && $this->isHidden($type, $d, (int)$fileId)) {
				continue;   // left out (counted above, so the filter still shows how many there are)
			}
			$hits[] = [
				'fileId' => (int)$fileId,
				'name' => (string)$d['name'],
				'path' => $path,
				'type' => $type,
				'mime' => (string)$d['mimetype'],
				'size' => (int)$d['size'],
				'mtime' => (int)$d['mtime'],
				'title' => $d['title'] !== null && $d['title'] !== '' ? (string)$d['title'] : null,
				'tags' => $d['tags'] ? array_values(array_filter(explode(',', (string)$d['tags']))) : [],
				'status' => (int)$d['status'],
				'shared' => $shared,
				'owner' => $shared ? (string)$d['owner'] : null,
				'del' => !$shared,   // may be deleted by a swipe (1.2.3.34): one's own, never someone else's
				'score' => $words === [] ? 0 : (int)$score,
				'thumb' => $thumb,
				'why' => IndexStore::reason((int)$d['status'], $d['note'] ?? null),
				'pinned' => isset($this->pinned[(int)$fileId]),
			];
			if ($this->privMark !== null && !MailService::isMail((int)$fileId) && ($this->privMark)($path, (int)$fileId)) {
				$hits[count($hits) - 1]['priv'] = true;   // unlocked: a lock on its card
			}
			if (($d['kind'] ?? '') === MailService::KIND) {
				// a mail (1.1.1.120): its sender for the list; the path is "/<account>/<folder>/<uid>"
				// del: the user lets mails be deleted from the list (1.1.2.23, personal settings)
				$this->mailDel ??= \OCP\Server::get(\OCP\IConfig::class)->getUserValue($uid, 'fundus', 'mail_delete', '0') === '1';
				$hits[count($hits) - 1]['mail'] = ['from' => (string)($d['note'] ?? ''), 'att' => ($d['thumb'] ?? '') === MailService::ATT, 'del' => $this->mailDel];
				$hits[count($hits) - 1]['why'] = null;
			}
		}

		// mails that can go to their account's spam folder: swipe to the right (1.1.2.26)
		$mailIdx = [];
		foreach ($hits as $i => $h) {
			if (isset($h['mail'])) {
				$mailIdx[(int)$h['fileId']] = $i;
			}
		}
		if ($mailIdx !== []) {
			try {
				foreach (\OCP\Server::get(MailService::class)->spamable($uid, array_keys($mailIdx)) as $fid => $yes) {
					$hits[$mailIdx[$fid]]['mail']['spam'] = $yes;
				}
				// not read yet: a dot on the card (1.1.2.80)
				foreach (\OCP\Server::get(MailService::class)->unread($uid, array_keys($mailIdx)) as $fid => $yes) {
					$hits[$mailIdx[$fid]]['mail']['unread'] = $yes;
				}
			} catch (\Throwable $e) {
				// no swipe to the right then
			}
		}
		$this->lap('check');
		$this->timing['n_hits'] = count($hits);
		$this->timing['n_shared'] = $foreignChecked;
		if ($ord !== null) {
			$pos = $ord['pos'];
			usort($hits, fn ($a, $b) => $pos[$a['fileId']] <=> $pos[$b['fileId']]);
		} else match ($sort) {
			'date' => usort($hits, fn ($a, $b) => $b['mtime'] <=> $a['mtime']),
			'date_asc' => usort($hits, fn ($a, $b) => $a['mtime'] <=> $b['mtime']),
			'name' => usort($hits, fn ($a, $b) => strnatcasecmp($a['name'], $b['name'])),
			'name_desc' => usort($hits, fn ($a, $b) => strnatcasecmp($b['name'], $a['name'])),
			'ocr' => usort($hits, fn ($a, $b) => $this->ocrTime($b) <=> $this->ocrTime($a) ?: $b['mtime'] <=> $a['mtime']),
			default => $hits = $this->literalFirst($hits, $words),
		};
		// every other order too (1.2.6.5, Jo: "Fundus to do", newest first, put newer files with "Fundus"
		// alone before "Fundus todo"): files where the words stand close together first, the rest after
		// them – each part in the chosen order
		// Words close together first (1.2.6.5, Jo: "Fundus todo" before newer installers with "Fundus" alone):
		// files where they stand close in the name or title first (1.2.6.11, Jo: "Fundus todo.md" before newer
		// notes that only mention "fundus to do" in their text), then close in the text, then the rest – each
		// part in the chosen order. "Best match": its closeness bonus orders the text, only the name/title
		// part is split off here.
		if ($ord === null && count($words) >= 2 && $this->adv === null && count($hits) > 1) {
			$near = $this->nearSet(array_map(fn ($h) => (int)$h['fileId'], $hits), $words, $sort === 'score');
			if ($near !== []) {
				$parts = [2 => [], 1 => [], 0 => []];
				foreach ($hits as $h) {
					$parts[$near[(int)$h['fileId']] ?? 0][] = $h;
				}
				$hits = array_merge($parts[2], $parts[1], $parts[0]);
			}
			$this->lap('near');
		}
		// Filter "Pinned": pinned entries at the top of the list (1.1.0.27/29), among themselves in the
		// chosen order too (usort and the filters keep the order: a stable split)
		if ($ord === null && $this->pinFirst) {
			$hits = array_merge(
				array_values(array_filter($hits, fn ($h) => $h['pinned'])),
				array_values(array_filter($hits, fn ($h) => !$h['pinned']))
			);
		}

		$albumFavs = null;
		if ($albumKey !== '') {
			// an album opened (1.1.0.73): its songs only, in their order on the album
			$hits = $this->albumOrder($this->albumSongs($hits, $albumKey));
			// how many of them are favourites (1.1.1.36): the album's star in the app and on the page
			$albumFavs = ['favs' => count(array_filter($hits, fn ($h) => !empty($h['pinned']))), 'count' => count($hits),
				// all its songs and which are favourites (1.1.1.56): the app and page count the star from them
				'ids' => array_values(array_map(fn ($h) => (int)$h['fileId'], $hits)),
				'pins' => array_values(array_map(fn ($h) => (int)$h['fileId'], array_filter($hits, fn ($h) => !empty($h['pinned']))))];
		} elseif ($ord === null) {
			// music: the words in one of its tags only ("Title", "Artist", "Album" with "Music & audio")
			if ($afield !== '') {
				$hits = $this->audioFieldFilter($hits, $afield, $words, $patterns, $phrases);
			}
			$noWords = $words === [] && $patterns === [] && $phrases === [];
			// music: the songs of one album together, in their order on the album (1.1.0.72) – "Title"
			// without words: the titles A–Z instead (1.1.1.4)
			if ($afield === 'title' && $noWords) {
				$hits = $this->titleOrder($hits);
			} else {
				$hits = $this->albumOrder($hits);
			}
			if ($albumList) {
				// "Artist", "Album": one entry per album; without words A–Z: by artist (Jo 04.12.2026),
				// by album name (1.1.1.4)
				$hits = $this->albumHits($hits, $sort, $noWords ? $afield : '');
			}
		}
		// the letters of the A–Z bar (1.1.1.4): where each first letter starts in the whole list
		$alpha = null;
		if ($albumKey === '' && in_array($afield, ['artist', 'album', 'title'], true)) {
			[$hits, $alpha] = $this->alphaIndex($hits, $afield, $words === [] && $patterns === [] && $phrases === []);
		}

		// Only what still exists is shown: an entry whose file is gone (deleted, moved to the trash
		// without Fundus being told) leaves the index here and the next one moves up.
		$this->lap('sort');
		$total = count($hits);
		$this->noteKeys($hits);
		// searched while browsing the filing (1.3.6.22): how many of the matches lie in each binder or tab one could go into next
		$inPlaces = null;
		if ($ord === null && !empty($p['places']) && $counting) {
			try {
				$inPlaces = \OCP\Server::get(BinderService::class)->hitsIn($uid, (string)($p['binder'] ?? ''), array_column($hits, 'fileId'));
			} catch (\Throwable $e) {
				// no numbers then: the cards stay away, as before
			}
		}
		if ($ord !== null) {
			$first = $ord['offset'];
			[$offset, $limit, $cursor] = [0, $ord['limit'], true];
		} else {
			$first = 0;
			if ($ordKey !== '') {
				$this->orderKeep($ordKey, $hits, ['total' => $total, 'capped' => $capped, 'partOf' => $partOf, 'atEnd' => $atEnd, 'around' => $around]);
			}
			// the place in it: a number, or a known entry as the cursor
			[$offset, $limit, $cursor] = self::place($p, $hits, $offset, $limit);
		}
		$page = [];
		$i = $offset;
		$home = null;
		while (count($page) < $limit && $i < count($hits)) {   // commits: only an entry whose file is gone
			$h = $hits[$i++];
			if (!$h['shared'] && !MailService::isMail((int)$h['fileId'])) {
				try {
					$home ??= $this->root->getUserFolder($uid);
					$gone = $home->getById((int)$h['fileId']) === [];
				} catch (\Throwable $e) {
					$gone = false;   // when in doubt: show it
				}
				if ($gone) {
					$this->store->removeDoc((int)$h['fileId']);
					$total--;
					continue;
				}
			}
			$page[] = $h;
		}
		if ($ord !== null) {
			if ($page === [] && $ord['more'] && $limit > 0) {
				return $this->run($uid, $asGiven, false);   // all of that part is gone by now: worked out anew
			}
			$total = $ord['total'];
			$offset = $first;
			$capped = $ord['capped'];
			$partOf = $ord['partOf'];
			$atEnd = $ord['atEnd'];
			$around = $ord['around'];
		}
		$rest = $i < count($hits) || ($ord !== null && $ord['more']) || ($capped && !($around && $partOf > 0 && $atEnd));
		$this->lap('page');
		$page = $this->dressDocs($page, $uid);
		$this->lap('filing');   // the binders on the cards – apart from the texts since 1.3.3.21: Jo's server took 0.8 s for "0 MB texts"
		$contents = $this->store->contents(array_column($page, 'fileId'));
		$this->lap('texts');
		$this->timing['kb_texts'] = round(array_sum(array_map('strlen', $contents)) / 1024);
		$qStems = [];
		foreach ($words as $w) {
			$qStems[$w] = $this->tokenizer->searchStems($w);
		}
		// the word variants (1.2.6.3) show in the text piece too
		$varWords = [];
		$varPhrases = [];
		foreach ($this->variants as $v) {
			if ($v['phrase'] !== null) {
				$varPhrases[] = $v['phrase'];
			} else {
				array_push($varWords, ...$v['words']);
			}
		}
		foreach (array_unique($varWords) as $w) {
			$qStems[$w] ??= $this->tokenizer->searchStems($w);
		}
		// the typed words close together: where the text piece starts (1.2.6.17)
		// closest first: as typed right next to each other, a variant right next to each other ("todo" for
		// "to do"), then as typed and as a variant with up to 3 words between
		$nearRes = $this->adv === null && $phrases === [] && $patterns === []
			? [$this->nearRegexes($words, 0, true), $this->nearRegexes($words, 0, false), $this->nearRegexes($words, 3, true), $this->nearRegexes($words, 3, false)]
			: [];
		foreach ($page as &$h) {
			if ($h['type'] === 'audio') {
				// the song's album (1.1.1.56): the album's star switches it in the app and page at once
				$h['ak'] = self::albumKeyOf(AudioTags::slots((string)($contents[$h['fileId']] ?? '')), $h['path']);
			}
			if ($h['type'] === 'audio' && $h['thumb'] !== '@') {
				$ak = $h['ak'];
				// a song without a cover of its own: the cover of another song of its album (1.1.1.9, Jo:
				// only the first song of an album carried it)
				$sib = $ak === null ? null : $this->albumCover((string)($h['owner'] ?? $uid), $h['path'], $ak);
				if ($sib !== null) {
					$h['thumb'] = '@';
					$h['coverId'] = $sib['id'];
					$h['cover'] = 's' . $sib['mtime'];   // in the picture's address: a changed cover loads anew
				} elseif ($ak !== null && $this->coversOn && ($v = $this->covers->version($ak)) !== null) {
					$h['thumb'] = '@';
					$h['cover'] = 'o' . $v;   // in the picture's address: a new or removed one loads anew
				}
			}
			$h['marks'] = $this->hitMarks(($contents[$h['fileId']] ?? '') . ' ' . $h['name'] . ' ' . ($h['title'] ?? ''), $qStems);
			// the text piece shows where it matched – also when only another form of the word did
			$h['snippet'] = $h['type'] === 'album'
				? $h['album']['year']
				: ($h['type'] === 'audio'
				? AudioTags::pretty((string)($contents[$h['fileId']] ?? ''))   // music: its tags as one line
				: $this->snippet($contents[$h['fileId']] ?? '', array_merge($words, $patterns, $h['marks'], $varWords), $phrases, $nearRes, $varPhrases));
			// a clip without picture: the start of its text, for the little page in its place
			if ($h['type'] === 'clip' && empty($h['thumb'])) {
				$h['lead'] = mb_substr(trim((string)preg_replace('/\s+/u', ' ', $contents[$h['fileId']] ?? '')), 0, 400, 'UTF-8');
			}
		}
		unset($h);
		$this->lap('snippets');

		// Words and their stems, for highlighting ("rechnungen" also marks "Rechnung"); patterns as they are.
		$marks = array_merge($words, $patterns);
		foreach ($words as $w) {
			foreach (array_merge($this->tokenizer->spellings($w), $this->tokenizer->searchStems($w)) as $s) {
				if (mb_strlen($s, 'UTF-8') >= 3) {
					$marks[] = $s;
				}
			}
		}
		// the word variants (1.2.6.3): "todo" marked for "to do", and "to do" for "todo"
		foreach ($this->variants as $v) {
			if ($v['phrase'] !== null) {
				$phrases[] = $v['phrase'];
			} else {
				array_push($marks, ...$v['words']);
			}
		}
		// Phrases are marked as a whole (the page joins their words across spaces and line breaks).
		$marks = array_values(array_unique(array_merge($phrases, $marks)));

		// more: the list was cut off – there are more than "total" (shown as "2 000+").
		return ['total' => $total, 'more' => $capped, 'offset' => $offset, 'limit' => $limit, 'words' => $words, 'marks' => $marks,
			'typeCounts' => $counting ? $typeCounts : null, 'hits' => $this->ocrMark($page), 'alpha' => $alpha, 'albumFavs' => $albumFavs, 'favRev' => $favRev,
			'near' => $around ? $near : 0, 'partOf' => $partOf, 'cursor' => $cursor,
			// anything after this part? A cut off list goes on past its end, but for the end of a part around an entry
			'rest' => $rest] + ($inPlaces !== null ? ['inPlaces' => (object)$inPlaces] : []) + ($filingOld ? ['filingPending' => true] : []) + ($this->placesWait ? ['placesPending' => true] : []);
	}

	/** The file ids of an album's songs (albumKeyOf), as the opened album lists them (1.1.1.36). */
	public function albumFileIds(string $uid, string $albumKey): array {
		$ids = [];
		for ($offset = 0; $offset < 5000; $offset += 100) {   // commits: reads only
			$r = $this->search($uid, ['type' => 'audio', 'album' => $albumKey, 'limit' => 100, 'offset' => $offset, 'sort' => 'date']);
			foreach ($r['hits'] as $h) {
				if ((int)$h['fileId'] > 0) {
					$ids[] = (int)$h['fileId'];
				}
			}
			if ($offset + 100 >= (int)$r['total']) {
				break;
			}
		}
		return array_values(array_unique($ids));
	}

	/** Sort key: lower case, accents gone ("Ärzte" by A), leading quotes and brackets ignored. */
	private static function alphaKey(string $s): string {
		$s = trim($s);
		$t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
		if (is_string($t) && $t !== '') {
			$s = $t;
		}
		return strtolower(ltrim($s, " \t\"'`´‘’“”„«»([{<¡¿-_.,:;!?*~^"));
	}

	/** The letter of the A–Z bar: A–Z, anything else '#'. */
	private static function alphaLetter(string $s): string {
		$c = strtoupper(substr(self::alphaKey($s), 0, 1));
		return $c >= 'A' && $c <= 'Z' && strlen($c) === 1 ? $c : '#';
	}

	/**
	 * Document type and sender for the list (1.2.6.37), the places in the user's filing binders (1.2.7.1): ids, and the admin's names where given. And the
	 * card's heading (1.2.6.45, Jo: a Wirtschaftsplan showed as "Microsoft Word - 00012345.docx"): a stored title
	 * that says nothing is left out, the subject from the first page takes its place (titleFrom 'subject').
	 */
	/** The cards came without their places: the filing has to be counted first (1.3.6.9). */
	private bool $placesWait = false;

	private function dressDocs(array $page, string $uid = ''): array {
		$docIds = array_column(array_filter($page, fn ($h) => !in_array($h['type'] ?? '', ['folder', 'album'], true)), 'fileId');
		$cls = $this->store->classesOf($docIds);
		// the places in the user's filing binders (1.2.7.1): "Car › B-XY123 › Insurance"
		$places = [];
		if ($uid !== '' && $docIds !== []) {
			try {
				$paths = [];
				foreach ($page as $h) {
					if (isset($h['path']) && empty($h['mail'])) {
						$paths[(int)$h['fileId']] = (string)$h['path'];
					}
				}
				$filing = \OCP\Server::get(BinderService::class);
				$places = $filing->placesOf($uid, $docIds, $paths, true);
				$this->placesWait = $filing->cardsWait();
			} catch (\Throwable $e) {
				$places = [];   // without them – the list still comes
			}
		}
		$rules = DocRules::current();
		foreach ($page as &$h) {
			if (($h['title'] ?? null) !== null && in_array($h['type'] ?? '', ['pdf', 'office'], true)) {
				$h['title'] = TitleFilter::useful((string)$h['title']);
			}
			if (isset($places[$h['fileId']])) {
				$h['places'] = array_map(fn ($p) => ['id' => $p['id'], 'path' => $p['path']], $places[$h['fileId']]);
			}
			if (isset($cls[$h['fileId']])) {
				[$t, $s, $a, $sub, $hand] = $cls[$h['fileId']] + [3 => '', 4 => 0];
				$h['doctype'] = $t !== '' ? $t : null;
				$h['sender'] = $s !== '' ? $s : null;
				if ($t !== '' && ($l = DocRules::label($rules, 'types', $t))[1]) {
					$h['doctypeName'] = $l[0];
				}
				if ($sub !== '' && ($hand & IndexStore::HAND_SUBJECT)) {
					$h['title'] = $sub;   // a subject the user set comes first (1.2.6.55)
					$h['titleFrom'] = 'hand';
				} elseif ($sub !== '' && ($h['title'] ?? null) === null && empty($h['mail'])) {
					$h['title'] = $sub;
					$h['titleFrom'] = 'subject';
				} elseif ($sub !== '' && ($h['type'] ?? '') === 'mail') {
					$h['title'] = $sub;   // a mail's subject with its order or document number (1.2.6.51)
					$h['titleFrom'] = 'subject';
				}
			}
		}
		unset($h);
		return $page;
	}

	/** "Title" without words (1.1.1.4): the songs A–Z by their title (the file name without one). */
	private function titleOrder(array $hits): array {
		$texts = $this->store->contents(array_column(array_filter($hits, fn ($h) => $h['type'] === 'audio'), 'fileId'));
		$key = [];
		foreach ($hits as $i => $h) {
			$t = trim(AudioTags::slots((string)($texts[$h['fileId']] ?? ''))[0]);
			$key[$i] = self::alphaKey($t !== '' ? $t : $h['name']);
		}
		uksort($hits, fn ($a, $b) => strnatcmp($key[$a], $key[$b]) ?: strnatcasecmp($hits[$a]['name'], $hits[$b]['name']));
		return array_values($hits);
	}

	/**
	 * The A–Z bar (1.1.1.4): each entry's letter by the field asked for (artist, album, title), the
	 * first entry of each letter marked (a small heading in the list – only when the list runs A–Z,
	 * that is without words) and where each letter starts.
	 *
	 * @return array{0: array, 1: array<string,int>}
	 */
	private function alphaIndex(array $hits, string $field, bool $sorted): array {
		$songs = array_filter($hits, fn ($h) => $h['type'] === 'audio');
		$texts = $songs === [] ? [] : $this->store->contents(array_column($songs, 'fileId'));
		$alpha = [];
		foreach ($hits as $i => $h) {
			if ($h['type'] === 'album') {
				$v = $field === 'artist' ? $h['album']['artist'] : $h['name'];
			} else {
				$sl = AudioTags::slots((string)($texts[$h['fileId']] ?? ''));
				$v = trim($field === 'artist' ? ($sl[3] !== '' ? $sl[3] : $sl[1]) : ($field === 'album' ? $sl[2] : $sl[0]));
				if ($v === '') {
					$v = $h['name'];
				}
			}
			$l = self::alphaLetter((string)$v);
			$hits[$i]['letter'] = $l;
			if (!isset($alpha[$l])) {
				$alpha[$l] = $i;
				if ($sorted) {
					$hits[$i]['letterFirst'] = true;
				}
			}
		}
		return [$hits, $alpha];
	}

	/**
	 * Candidates for a phrase: files containing all its words (same word stem, any order).
	 * A phrase without searchable words ("to be") falls back to a text search in names and contents.
	 *
	 * @return array<int,int> file_id => score
	 */
	private function phraseCandidates(string $ph): array {
		// a word with a wildcard ("hans*", "m?ller") narrows nothing here – the exact check further below
		// takes it (1.1.8.28: before, "hans*@…" looked for the word "hans" only)
		$plain = array_filter(preg_split('/[^\p{L}\p{N}*?]+/u', $ph, -1, PREG_SPLIT_NO_EMPTY) ?: [], fn ($x) => !preg_match('/[*?]/', $x));
		$words = array_values(array_unique($this->tokenizer->words(implode(' ', $plain))));
		// a sequence ("1_2_6_6", "v1.2.6.6"; 1.2.6.9): from the index's sequence terms that start with it
		// (Tokenizer::compounds) – the word index alone would give every file with "v1", a look through
		// all texts took long
		if (self::compoundTerm($ph) === $ph) {
			$out = $this->sequenceCandidates($ph);
			// not on the allow-list for running text (1.2.6.28: "52.123456", "a320-214", "12,5"), or not among a
			// document's terms: the files holding all its words – the exact check further below takes it
			if ($words === [] || ($out !== [] && Tokenizer::indexSequence(mb_strtolower($ph, 'UTF-8')))) {
				return $out;
			}
			foreach ($this->wordCandidates($words) as $f => $sc) {
				$out[$f] ??= $sc;
			}
			return $out;
		}
		if ($words === []) {
			$out = [];
			foreach ($this->store->docsByText(mb_strtolower($ph, 'UTF-8')) as $id) {
				$out[$id] = 10;
			}
			return $out;
		}
		return $this->wordCandidates($words);
	}

	/**
	 * Files holding every one of the words (ANDed), doubled: a phrase is a strong signal.
	 * @return array<int,int> file id → score
	 */
	private function wordCandidates(array $words): array {
		$scores = null;
		foreach ($words as $w) {
			$m = $this->matchWord($w);
			$ws = $this->store->postings($m['exact']);
			if ($ws === []) {   // only the stem as a prefix (e.g. a word cut by the stemmer)
				$ws = $this->store->postings($m['prefix']);
			}
			$scores = $scores === null ? $ws : $this->intersect($scores, $ws);
			if ($scores === []) {
				return [];
			}
		}
		// A phrase is a strong signal: rank its hits higher than loose word matches.
		return array_map(fn ($s) => $s * 2, $scores ?? []);
	}

	/**
	 * Files with a sequence of letters and digits (1.2.6.9): the sequence terms starting with it (the
	 * exact check comes later). Until every entry read before has them (IndexStore::fillCompounds),
	 * also the file names holding it.
	 * @return array<int,int> file id → score
	 */
	private function sequenceCandidates(string $ph): array {
		$key = Tokenizer::compoundKey($ph);
		$out = [];
		foreach ($this->store->postings($this->store->termIdsLike([$this->store->escapeLike($key) . '%'])) as $f => $w) {
			$out[$f] = $w * 2;
		}
		if (!$this->store->compoundsDone()) {
			$parts = array_map(fn ($p) => $this->store->escapeLike($p), explode('_', $key));
			foreach ($this->store->docsByNamePattern('%' . implode('_', $parts) . '%') as $id) {
				$out[$id] ??= 20;
			}
		}
		return $out;
	}

	/**
	 * Keeps only files where every phrase occurs word for word (in name, path, title or text).
	 * Texts are fetched in small portions, so large result sets do not fill the memory.
	 */
	private function keepPhraseHits(array $scores, array $docs, array $phrases): array {
		$res = array_map(fn ($ph) => $this->phraseRegex($ph), $phrases);
		$out = [];
		foreach (array_chunk(array_keys($scores), 100) as $chunk) {
			$texts = $this->store->contents($chunk);
			$cls = $this->store->classesOf($chunk);   // a sender or subject set by hand, as tags (1.3.5.3)
			foreach ($chunk as $id) {
				$d = $docs[$id] ?? null;
				if ($d === null) {
					continue;
				}
				$hay = $d['name'] . "\n" . $d['path'] . "\n" . ($d['title'] ?? '') . "\n" . ($texts[$id] ?? '') . "\n" . str_replace(',', "\n", (string)($d['tags'] ?? ''))
					. "\n" . ($cls[$id][1] ?? '') . "\n" . ($cls[$id][3] ?? '');
				foreach ($res as $re) {
					if (!preg_match($re, $hay)) {
						continue 2;
					}
				}
				$out[$id] = $scores[$id];
			}
		}
		return $out;
	}

	/** "We live here" → the words in this order, separated only by spaces, punctuation or line breaks. */
	public function phraseRegex(string $ph): string {
		if (QueryParser::isMail($ph)) {
			// a mail address (1.1.8.27): exactly this one – not a longer one around it ("x.ops@…", "…com.au")
			// * any address characters, ? one of them (1.1.8.28)
			$c = '[\p{L}\p{N}._%+\-]';
			$body = '';
			foreach (preg_split('//u', $ph, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $ch) {
				$body .= $ch === '*' ? $c . '*' : ($ch === '?' ? $c : preg_quote($ch, '~'));
			}
			return '~(?<![\p{L}\p{N}._%+\-])' . $body . '(?![\p{L}\p{N}_%+\-]|\.[\p{L}\p{N}])~iu';
		}
		$parts = preg_split('/[^\p{L}\p{N}*?]+/u', $ph, -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$one = function (string $part): string {
			$x = '';
			foreach (preg_split('//u', $part, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
				$x .= match ($ch) {
					'*' => '[\p{L}\p{N}]*',
					'?' => '[\p{L}\p{N}]',
					default => preg_quote($ch, '~'),
				};
			}
			return $x;
		};
		$sep = '[^\p{L}\p{N}]+';
		$re = '';
		$words = 0;
		foreach ($parts as $n => $part) {
			if ($part === '*' && count($parts) > 1) {
				// "a * b" (1.1.1.99, as at Google): a * of its own stands for one or more whole words
				$re .= $n === 0 ? '(?:[\p{L}\p{N}]+' . $sep . ')+' : '(?:' . $sep . '[\p{L}\p{N}]+)+';
				continue;
			}
			$prevStar = $n > 0 && $parts[$n - 1] === '*';
			$re .= ($n === 0 || ($prevStar && $n - 1 === 0) ? '' : $sep) . $one($part);
			$words++;
		}
		// starting with a digit, it may follow a letter: "1_2_6_6" in "v1_2_6_6" (1.2.6.7), never another digit
		$start = preg_match('/^\p{N}/u', $parts[0] ?? '') ? '(?<!\p{N})' : '(?<![\p{L}\p{N}])';
		return '~' . $start . $re . '(?![\p{L}\p{N}])~iu';
	}

	/**
	 * A typed term of letters and digits joined by punctuation, with a digit in it ("1_2_6_6",
	 * "v1.2.6.6", "IMG_1234"), without the punctuation around it – else null. Searched as a phrase.
	 */
	public static function compoundTerm(string $t): ?string {
		if (strpbrk($t, '*?') !== false || QueryParser::isMail($t)) {
			return null;
		}
		$t = (string)preg_replace('/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/u', '', $t);
		return preg_match('/^[\p{L}\p{N}]+(?:[^\p{L}\p{N}\s]+[\p{L}\p{N}]+)+$/u', $t) && preg_match('/\p{N}/u', $t) ? $t : null;
	}

	/**
	 * Candidates of the advanced input: per alternative the files of its positive conditions from
	 * the word index (ANDed), all alternatives together (ORed). An alternative without such a
	 * condition ("-telekom", "100..500" alone) starts from the newest entries, as an empty search.
	 * @return array<int,int> file id → score
	 */
	private function advScores(string $uid, array $p, string $sort, bool &$capped): array {
		$all = [];
		foreach ($this->adv as $b => $branch) {   // commits: reads only
			$set = null;
			$ranges = [];
			foreach ($branch as $lit) {
				if ($lit['not']) {
					continue;
				}
				$a = $lit['a'];
				if ($a['k'] === 'range') {
					$ranges[] = $a;
					continue;
				}
				$x = $this->atomCandidates($a);
				if ($x === null) {
					continue;
				}
				$set = $set === null ? $x : $this->intersect($set, $x);
				if ($set === []) {
					break;
				}
			}
			if ($set === null && $ranges !== []) {
				// only a number range: the numbers in the index between its ends
				$set = [];
				foreach ($this->store->postings($this->store->numberTerms($ranges[0]['lo'], $ranges[0]['hi'])) as $f => $w) {
					$set[$f] = $w;
				}
			}
			if ($set === null) {
				$recent = $this->store->recentDocs($uid, self::MAX_RECENT + 1, (string)($p['type'] ?? ''), $sort,
					(string)($p['folder'] ?? ''), $this->day((string)($p['from'] ?? ''), false), $this->day((string)($p['to'] ?? ''), true),
					false, array_keys($this->pinned), (array)($p['ext'] ?? []), $this->access->areas($uid, (string)($p['folder'] ?? '')));
				if (count($recent) > self::MAX_RECENT) {
					$capped = true;
					$recent = array_slice($recent, 0, self::MAX_RECENT, true);
				}
				$set = [];
				foreach ($recent as $id => $row) {
					$set[$id] = 1;
				}
			}
			$this->advSets[$b] = $set;
			foreach ($set as $f => $sc) {
				$all[$f] = max($all[$f] ?? 0, $sc);
			}
		}
		return $all;
	}

	/**
	 * Whether the advanced input holds one condition that means something: a word of its own (not
	 * "der", not one letter or digit), a phrase, a field, a range, "near" – also negated ("-telekom").
	 */
	private function advMeans(): bool {
		foreach ($this->adv as $branch) {
			foreach ($branch as $lit) {
				$a = $lit['a'];
				if ($a['k'] !== 'word' || $this->wordSet((string)$a['v']) !== null) {
					return true;
				}
			}
		}
		return false;
	}

	/** Files that may hold a condition, from the word index; null: no restriction from it. */
	private function atomCandidates(array $a): ?array {
		return match ($a['k']) {
			'word' => $this->wordSet($a['v']),
			'phrase' => $this->phraseSet($a['v']),
			'field' => $a['phrase'] ? $this->phraseSet($a['v']) : $this->wordSet($a['v']),
			'near' => ($x = $this->wordSet($a['a'])) === null ? $this->wordSet($a['b'])
				: (($y = $this->wordSet($a['b'])) === null ? $x : $this->intersect($x, $y)),
			default => null,
		};
	}

	private function phraseSet(string $ph): ?array {
		$key = '"' . $ph;
		if (!array_key_exists($key, $this->atomSets)) {
			$this->atomSets[$key] = trim(str_replace('*', '', $ph)) === '' ? null : $this->phraseCandidates($ph);
		}
		return $this->atomSets[$key];
	}

	/** A word (with its word beginnings, as the plain search) or a wildcard term. */
	private function wordSet(string $w): ?array {
		$key = 'w' . mb_strtolower($w, 'UTF-8');
		if (array_key_exists($key, $this->atomSets)) {
			return $this->atomSets[$key];
		}
		if (strpbrk($w, '*?') !== false) {
			$set = preg_match('/[^*?]/u', $w) ? $this->patternScores(mb_strtolower($w, 'UTF-8')) : null;
		} else {
			$ws = $this->tokenizer->words($w);
			$set = null;
			foreach ($ws as $x) {
				$m = $this->matchWord($x);
				$one = $this->store->postings($m['exact']);
				foreach ($this->store->postings($m['prefix']) as $f => $wt) {
					$one[$f] = max($one[$f] ?? 0, intdiv($wt, 2) + 1);
				}
				$set = $set === null ? $one : $this->intersect($set, $one);
			}
		}
		return $this->atomSets[$key] = $set;
	}

	/**
	 * The advanced input checked file by file: it stays when one alternative holds – each of its
	 * conditions true (or, marked "not", false). Texts are read in small portions, only if needed.
	 */
	private function advKeep(array $scores, array $docs, bool $namesOnly): array {
		$needText = false;
		foreach ($this->adv as $branch) {
			foreach ($branch as $lit) {
				$k = $lit['a']['k'];
				if (in_array($k, ['phrase', 'near', 'range'], true) || ($k === 'field' && $lit['a']['f'] === 'text')) {
					$needText = true;
				}
			}
		}
		$out = [];
		foreach (array_chunk(array_keys($scores), 100) as $chunk) {
			$texts = $needText && !$namesOnly ? $this->store->contents($chunk) : [];
			foreach ($chunk as $id) {
				$d = $docs[$id] ?? null;
				if ($d === null) {
					continue;
				}
				$text = (string)($texts[$id] ?? '');
				foreach ($this->adv as $b => $branch) {
					if (!isset($this->advSets[$b][$id])) {
						continue;
					}
					foreach ($branch as $lit) {
						// a word without a meaning of its own ("der", one letter) is no condition – also not as "-der"
						if ($lit['a']['k'] === 'word' && !$namesOnly && $this->wordSet($lit['a']['v']) === null) {
							continue;
						}
						if ($this->holds($lit['a'], (int)$id, $d, $text, $namesOnly) === $lit['not']) {
							continue 2;
						}
					}
					$out[$id] = $scores[$id];
					break;
				}
			}
		}
		return $out;
	}

	/** One condition for one file. */
	private function holds(array $a, int $id, array $d, string $text, bool $namesOnly): bool {
		$name = (string)$d['name'];
		$hay = $namesOnly ? $name : $name . "\n" . $d['path'] . "\n" . ($d['title'] ?? '') . "\n" . $text;
		switch ($a['k']) {
			case 'word':
				if ($namesOnly) {
					return $this->nameMatches($name, [$a['v']]);
				}
				$set = $this->wordSet($a['v']);
				return $set === null || isset($set[$id]);
			case 'phrase':
				return (bool)preg_match($this->phraseRegex($a['v']), $hay);
			case 'field':
				$v = $a['v'];
				return match ($a['f']) {
					'title' => $a['phrase']
						? (bool)preg_match($this->phraseRegex($v), $name . "\n" . ($d['title'] ?? ''))
						: ($this->nameMatches($name, [$v]) || ($d['title'] !== null && $d['title'] !== '' && $this->nameMatches((string)$d['title'], [$v]))),
					'path' => $a['phrase']
						? (bool)preg_match($this->phraseRegex($v), (string)$d['path'])
						: $this->nameMatches(str_replace('/', ' ', (string)$d['path']), [$v]),
					default => !$namesOnly && (bool)preg_match($a['phrase'] ? $this->phraseRegex($v) : $this->startRegex($v), $text),
				};
			case 'near':
				$x = $this->startRegex($a['a'], false);
				$y = $this->startRegex($a['b'], false);
				$gap = '(?:[^\p{L}\p{N}]+[\p{L}\p{N}]+){0,' . (int)$a['n'] . '}[^\p{L}\p{N}]+';
				return (bool)preg_match('~' . $x . '[\p{L}\p{N}]*' . $gap . $y . '~iu', $hay)
					|| (bool)preg_match('~' . $y . '[\p{L}\p{N}]*' . $gap . $x . '~iu', $hay);
			case 'range':
				if (preg_match_all('/(?<![\p{L}\p{N}.,])\d+(?:[.,]\d+)?(?![\p{L}])/u', $hay, $m)) {
					foreach ($m[0] as $num) {
						$f = (float)str_replace(',', '.', $num);
						if ($f >= $a['lo'] && $f <= $a['hi']) {
							return true;
						}
					}
				}
				return false;
		}
		return true;
	}

	/** A word as the start of a word ("rechn" finds "Rechnung"); * and ? inside a word. */
	private function startRegex(string $w, bool $whole = true): string {
		$x = '';
		foreach (preg_split('//u', $w, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
			$x .= match ($ch) {
				'*' => '[\p{L}\p{N}]*',
				'?' => '[\p{L}\p{N}]',
				default => preg_quote($ch, '~'),
			};
		}
		$x = '(?<![\p{L}\p{N}])' . $x;
		return $whole ? '~' . $x . '~iu' : $x;
	}

	/** Files in both lists, scores added. */
	private function intersect(array $a, array $b): array {
		$out = [];
		foreach ($a as $f => $s) {
			if (isset($b[$f])) {
				$out[$f] = $s + $b[$f];
			}
		}
		return $out;
	}

	/**
	 * A wildcard term ("rech*", "m?ller", "IMG_*.jpg", "*2014*").
	 * Letters/digits only: matched against the words of names and contents (word index).
	 * With other characters (. _ - …): matched against whole file and folder names.
	 *
	 * @return array<int,int> file_id => score
	 */
	private function patternScores(string $pat): array {
		if (preg_match('/[^\p{L}\p{N}*?]/u', $pat)) {
			$out = [];
			foreach ($this->store->docsByNamePattern($this->globToLike($pat)) as $id) {
				$out[$id] = 20;
			}
			return $out;
		}
		// Exact: stems that match the pattern as typed.
		$ids = $this->store->termIdsLike([$this->globToLike($pat)]);
		// The index holds word STEMS ("müller" → "müll", "bordkarten" → "bordkart"), so a pattern
		// like "m?ller" or "*karte*" does not match a stem as typed. Second pass: shorten each
		// literal part (endings are cut off by stemming), fetch those stems and keep the ones
		// that, with a usual ending put back, match the pattern.
		$relaxed = '';
		foreach (preg_split('/([*?])/u', $pat, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY) as $part) {
			if ($part === '*' || $part === '?') {
				$relaxed .= $part;
			} else {
				$len = mb_strlen($part, 'UTF-8');
				$relaxed .= $len >= 4 ? mb_substr($part, 0, max(2, $len - 5), 'UTF-8') . '*' : $part;
			}
		}
		if ($relaxed !== $pat) {
			$re = $this->globToRegex($pat, true, true);
			foreach ($this->store->termsLike($this->globToLike($relaxed), 5000) as $id => $term) {
				foreach (['', 'e', 'en', 'er', 'es', 'em', 'n', 's', 'ern', 'nen', 'ung', 'ungen'] as $end) {
					if (preg_match($re, $term . $end)) {
						$ids[] = $id;
						break;
					}
				}
			}
		}
		$out = [];
		foreach ($this->store->postings(array_values(array_unique($ids))) as $f => $w) {
			$out[$f] = intdiv($w, 2) + 1;
		}
		return $out;
	}

	/** "Rech*ung?" → "rech%ung_" with LIKE's own special characters escaped. */
	private function globToLike(string $pat): string {
		$out = '';
		foreach (preg_split('//u', $pat, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
			$out .= match ($ch) {
				'*' => '%',
				'?' => '_',
				default => $this->store->escapeLike($ch),
			};
		}
		return $out;
	}

	/** Regex for a wildcard term (for the name-only filter and the text excerpt). */
	private function globToRegex(string $pat, bool $wholeName, bool $wholeWord = false): string {
		$re = '';
		foreach (preg_split('//u', $pat, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
			$re .= match ($ch) {
				'*' => $wholeName && !$wholeWord ? '.*' : '[\p{L}\p{N}]*',
				'?' => $wholeName && !$wholeWord ? '.' : '[\p{L}\p{N}]',
				default => preg_quote($ch, '~'),
			};
		}
		return $wholeName ? '~^' . $re . '$~iu' : '~' . $re . '~iu';
	}

	/** A node of one's own that may be deleted (a share received from someone else: never). */
	private function ownDeletable(\OCP\Files\Node $n, string $uid): bool {
		try {
			$o = $n->getOwner();
			return ($o === null || $o->getUID() === $uid) && $n->isDeletable();
		} catch (\Throwable $e) {
			return false;
		}
	}

	/**
	 * Contents of one folder straight from Nextcloud (not from the index), so every subfolder and
	 * file is there – also those Fundus has not recorded (yet). Subfolders first, then files, each
	 * in the chosen order; type and period filters apply, the exclude list too.
	 */
	private function browse(string $uid, array $p, string $sort, int $offset, int $limit): array {
		$empty = ['total' => 0, 'more' => false, 'offset' => $offset, 'limit' => $limit, 'words' => [], 'marks' => [], 'typeCounts' => null, 'hits' => []];
		$folder = '/' . trim((string)$p['folder'], '/');
		$this->privacyFor($uid, $p);
		// a private folder while locked (1.2.7.86): as if it were empty
		if ($this->privHide !== null && $folder !== '/' && ($this->privHide)($folder, 0)) {
			return $empty;
		}
		try {
			$node = $this->root->getUserFolder($uid)->get(ltrim($folder, '/'));
		} catch (\Throwable $e) {
			return $empty;
		}
		if (!$node instanceof Folder) {
			return $empty;
		}
		$list = $node->getDirectoryListing();
		$docs = $this->store->docs(array_map(fn ($n) => (int)$n->getId(), $list));
		$hits = [];
		foreach ($list as $n) {
			$name = $n->getName();
			$path = rtrim($folder, '/') . '/' . $name;
			if ($this->excludes->isExcluded($uid, $path)) {
				continue;
			}
			$id = (int)$n->getId();
			if ($this->privHide !== null && ($this->privHide)($path, $id)) {
				continue;   // the private area locked (1.2.7.86)
			}
			$isDir = $n instanceof Folder;
			$mime = $isDir ? 'httpd/unix-directory' : (string)$n->getMimetype();
			$doc = $docs[$id] ?? null;
			[$type, $thumb] = !$isDir && $doc !== null ? $this->kindOf($doc, $path) : [$this->typeOf($mime, $name), null];
			$d = ['file_id' => $id, 'name' => $name, 'tags' => (string)($doc['tags'] ?? ''), 'mtime' => (int)$n->getMTime(), 'status' => (int)($doc['status'] ?? 0)];
			// Subfolders always show (one must be able to go on into them); files follow the filters.
			if (!$isDir && !$this->passes(['folder' => ''] + $p, $type, $path, $d)) {
				continue;
			}
			$hits[] = [
				'fileId' => $id,
				'name' => $name,
				'path' => $path,
				'type' => $type,
				'mime' => $mime,
				'size' => (int)$n->getSize(),
				'mtime' => (int)$n->getMTime(),
				'title' => $doc !== null && $doc['title'] !== null && $doc['title'] !== '' ? (string)$doc['title'] : null,
				'tags' => $doc !== null && $doc['tags'] ? array_values(array_filter(explode(',', (string)$doc['tags']))) : [],
				'status' => $doc !== null ? (int)$doc['status'] : 0,
				'shared' => false,
				'owner' => null,
				'del' => $this->ownDeletable($n, $uid),   // 1.2.3.34: one's own and deletable – not what others shared
				'score' => 0,
				'snippet' => '',
				'thumb' => $thumb,
				'why' => $doc !== null ? IndexStore::reason((int)$doc['status'], $doc['note'] ?? null) : null,
				'pinned' => isset($this->pinned[$id]),
			] + ($this->privMark !== null && ($this->privMark)($path, $id) ? ['priv' => true] : []);
		}
		$cmp = match ($sort) {
			'date_asc' => fn ($a, $b) => $a['mtime'] <=> $b['mtime'],
			'name' => fn ($a, $b) => strnatcasecmp($a['name'], $b['name']),
			'name_desc' => fn ($a, $b) => strnatcasecmp($b['name'], $a['name']),
			'ocr' => fn ($a, $b) => $this->ocrTime($b) <=> $this->ocrTime($a) ?: $b['mtime'] <=> $a['mtime'],
			default => fn ($a, $b) => $b['mtime'] <=> $a['mtime'],
		};
		// filter "Pinned": pinned entries first (1.1.0.29), then folders, each in the chosen order
		$pf = $this->pinFirst;
		usort($hits, fn ($a, $b) => ($pf ? ($b['pinned'] <=> $a['pinned']) : 0) ?: (($b['type'] === 'folder') <=> ($a['type'] === 'folder')) ?: $cmp($a, $b));
		$this->noteKeys($hits);
		[$offset, $limit, $cursor] = self::place($p, $hits, $offset, $limit);
		$page = array_slice($hits, $offset, $limit);
		return ['total' => count($hits), 'more' => false, 'offset' => $offset, 'limit' => $limit, 'words' => [], 'marks' => [],
			'typeCounts' => null, 'hits' => $this->ocrMark($this->dressDocs($page, $uid)), 'cursor' => $cursor, 'rest' => $offset + $limit < count($hits)];
	}

	/*
	 * The order of a list, remembered for its next parts (1.3.3.16). Every 30 entries more, the server looked through all
	 * 2 000 entries again: read them, checked each (exclusions, private area, shares), sorted – on Jo's server 1.5 to 3.5 s
	 * for each part (his video of 25.12.2026). Now the first answer keeps the entries' numbers in their order, and a
	 * following part reads and checks only its own.
	 *
	 * What must stay so:
	 *  - Only the ORDER is kept, never what an entry holds: name, favourite, read or not, the private area, shares and
	 *    exclusions are looked up anew for every part. An entry hidden or deleted meanwhile does not come back this way.
	 *  - A new list (no cursor in the question) is always worked out anew; the app asks so whenever something changed.
	 *  - The cursor not in the kept order, or too near its end while the list goes on: worked out anew, as without it.
	 *  - No cache on the server, or it is lost: everything works as before, only slower.
	 *  - Music lists by title, artist and album are left out: their order needs the songs' tags.
	 */
	private const ORDER_KEEP = 300;   // seconds

	private function orderCache(): ?\OCP\ICache {
		try {
			$f = \OCP\Server::get(\OCP\ICacheFactory::class);
			return $f->isAvailable() ? $f->createDistributed('fundus-order') : null;
		} catch (\Throwable $e) {
			return null;
		}
	}

	private function orderKey(string $uid, array $p, string $sort): string {
		foreach (['offset', 'limit', 'at', 'after', 'before', 'near', 'lead'] as $k) {
			unset($p[$k]);
		}
		ksort($p);
		// locked or not, and which are favourites where they decide the order: another list
		$pins = $this->pinFirst || str_contains((string)($p['type'] ?? ''), 'pinned') || ($p['fav'] ?? '') !== '' ? array_keys($this->pinned) : [];
		return md5(json_encode([$uid, $p, $sort, $this->adv, $this->privState, $pins, $this->pinFirst, 1]) ?: '');
	}

	private function orderKeep(string $key, array $hits, array $about): void {
		if (count($hits) <= 30) {
			return;   // all there already
		}
		$this->orderCache()?->set($key, json_encode($about + ['ids' => array_map(fn ($h) => (int)$h['fileId'], $hits)]), self::ORDER_KEEP);
	}

	/** The part asked for out of the order kept: its entries, and where they stand. null: to be worked out. */
	private function orderTake(string $key, array $p, int $limit): ?array {
		$how = null;
		foreach (['after', 'before', 'at'] as $h) {
			if (str_starts_with((string)($p[$h] ?? ''), 'f:')) {
				$how = $h;
				break;
			}
		}
		$raw = $how !== null ? $this->orderCache()?->get($key) : null;
		$o = is_string($raw) ? json_decode($raw, true) : null;
		if (!is_array($o) || !is_array($o['ids'] ?? null)) {
			return null;
		}
		$n = array_search((int)substr((string)$p[$how], 2), $o['ids'], true);
		if ($n === false) {
			return null;
		}
		$all = count($o['ids']);
		$from = match ($how) {
			'after' => $n + 1,
			'before' => max(0, $n - $limit),
			'at' => max(0, $n - max(0, min(100, (int)($p['lead'] ?? 20)))),
		};
		$size = $how === 'before' ? $n - $from : $limit;
		// the list goes on past what is kept here: near that end (or start) the part around the entry is asked for
		if (($o['capped'] && !($o['partOf'] > 0 && $o['atEnd']) && $from + $size >= $all) || ($o['partOf'] > 0 && $from === 0)) {
			return null;
		}
		$ids = array_slice($o['ids'], $from, $size + ($how === 'before' ? 0 : 10));   // some more, should one be gone
		$pos = array_flip($ids);
		return ['scores' => array_fill_keys($ids, 1), 'pos' => $pos, 'offset' => $from, 'limit' => $size, 'more' => $from + count($ids) < $all,
			'total' => (int)$o['total'], 'capped' => (bool)$o['capped'], 'partOf' => (int)$o['partOf'], 'atEnd' => (bool)$o['atEnd'], 'around' => (bool)$o['around']];
	}

	/**
	 * Where a part of the list begins (1.3.3.13, Jo: a known entry is the cursor, nobody counts places – after deleting,
	 * the counted place was wrong and entries were missing). Entries by key: 'f:' file id, 'a:' album.
	 * after: the part right behind it; before: the one right in front of it; at: around it, $lead entries before it.
	 *
	 * @return array{0:int,1:int,2:bool} offset, limit, whether the entry is in this list
	 */
	private static function place(array $p, array $hits, int $offset, int $limit): array {
		foreach (['after', 'before', 'at'] as $how) {
			$key = (string)($p[$how] ?? '');
			if ($key === '') {
				continue;
			}
			foreach ($hits as $n => $h) {
				if (self::keyOf($h) !== $key) {
					continue;
				}
				if ($how === 'after') {
					return [$n + 1, $limit, true];
				}
				if ($how === 'before') {
					$from = max(0, $n - $limit);
					return [$from, $n - $from, true];
				}
				return [max(0, $n - max(0, min(100, (int)($p['lead'] ?? 20)))), $limit, true];
			}
			return [$offset, $limit, false];
		}
		return [$offset, $limit, false];
	}

	/**
	 * Music: the searched words only in one of its tags (1.1.0.66) – "Title", "Artist" or "Album" in the
	 * filter, shown with "Music & audio" chosen. The tags are kept in the text as five slots
	 * (AudioTags::line); a word counts where a word of the tag starts with it, as in the marks.
	 */
	private function audioFieldFilter(array $hits, string $field, array $words, array $patterns, array $phrases): array {
		$slot = ['title' => [0], 'artist' => [1, 3], 'album' => [2]][$field] ?? null;
		if ($slot === null) {
			return $hits;
		}
		// a field button is AND-linked with "Music & audio" (Jo 04.12.2026): only music stays,
		// even when other kinds (photos, texts) are ticked too
		$hits = array_values(array_filter($hits, fn ($h) => $h['type'] === 'audio'));
		if ($words === [] && $patterns === [] && $phrases === []) {
			return $hits;
		}
		$res = [];
		foreach (array_merge($words, $patterns) as $w) {
			$res[] = '/(?<![\p{L}\p{N}])' . str_replace(['\*', '\?'], ['[\p{L}\p{N}._-]*', '[\p{L}\p{N}._-]'], preg_quote($w, '/')) . '/iu';
		}
		foreach ($phrases as $ph) {
			$parts = array_map(fn ($x) => preg_quote($x, '/'), preg_split('/[^\p{L}\p{N}]+/u', $ph, -1, PREG_SPLIT_NO_EMPTY) ?: []);
			if ($parts !== []) {
				$res[] = '/(?<![\p{L}\p{N}])' . implode('[^\p{L}\p{N}]+', $parts) . '/iu';
			}
		}
		$audio = $hits;
		$texts = $this->store->contents(array_column($audio, 'fileId'));
		$keep = [];
		foreach ($audio as $h) {
			$slots = AudioTags::slots((string)($texts[$h['fileId']] ?? ''));
			$text = implode("\n", array_map(fn ($i) => $slots[$i] ?? '', $slot));
			$ok = $text !== '';
			foreach ($res as $re) {
				if (!$ok || !preg_match($re, $text)) {
					$ok = false;
					break;
				}
			}
			if ($ok) {
				$keep[$h['fileId']] = true;
			}
		}
		return array_values(array_filter($hits, fn ($h) => isset($keep[$h['fileId']])));
	}

	/**
	 * Which album a song belongs to: its name plus its album artist – or, without one, its folder.
	 * Null without an album name. The same key opens the album (request parameter "album").
	 */
	public static function albumKeyOf(array $slots, string $path): ?string {
		$album = trim($slots[2]);
		if ($album === '') {
			return null;
		}
		$by = trim($slots[3]) !== '' ? trim($slots[3]) : dirname($path);
		return mb_strtolower($album . "\n" . $by, 'UTF-8');
	}

	/** @var array<string, array> songs with a cover, by folder (one search) */
	private array $coveredDirs = [];

	/**
	 * A song of the same album with a cover in its file (the same folder, the same album): its id and
	 * change time, or null.
	 */
	private function albumCover(string $owner, string $path, string $albumKey): ?array {
		$dir = dirname($path);
		$k = $owner . "\n" . $dir;
		if (!isset($this->coveredDirs[$k])) {
			$rows = $this->store->coveredInFolder($owner, $dir);
			$texts = $rows === [] ? [] : $this->store->contents(array_column($rows, 'file_id'));
			$list = [];
			foreach ($rows as $r) {
				$ak = self::albumKeyOf(AudioTags::slots((string)($texts[$r['file_id']] ?? '')), $r['path']);
				if ($ak !== null && !isset($list[$ak])) {
					$list[$ak] = ['id' => $r['file_id'], 'mtime' => $r['mtime']];
				}
			}
			$this->coveredDirs[$k] = $list;
		}
		return $this->coveredDirs[$k][$albumKey] ?? null;
	}

	/** The songs of one album (albumKeyOf). */
	private function albumSongs(array $hits, string $key): array {
		$hits = array_values(array_filter($hits, fn ($h) => $h['type'] === 'audio'));
		$texts = $this->store->contents(array_column($hits, 'fileId'));
		return array_values(array_filter($hits,
			fn ($h) => self::albumKeyOf(AudioTags::slots((string)($texts[$h['fileId']] ?? '')), $h['path']) === $key));
	}

	/**
	 * One entry per album instead of its songs (1.1.0.73, "Artist" and "Album" with "Music & audio"):
	 * cover, name, artist, year, number of songs. The albums keep the order of their first song (by artist A–Z, then year, for "Artist" without words);
	 * sorted by name, by the album's name. Songs without an album follow as they are.
	 */
	private function albumHits(array $hits, string $sort, string $az = ''): array {
		$texts = $this->store->contents(array_column(array_filter($hits, fn ($h) => $h['type'] === 'audio'), 'fileId'));
		$albums = [];
		$singles = [];
		foreach ($hits as $h) {
			if ($h['type'] !== 'audio') {
				continue;
			}
			$sl = AudioTags::slots((string)($texts[$h['fileId']] ?? ''));
			$k = self::albumKeyOf($sl, $h['path']);
			if ($k === null) {
				$singles[] = $h;
				continue;
			}
			if (!isset($albums[$k])) {
				$albums[$k] = ['rep' => $h, 'name' => trim($sl[2]), 'artist' => '', 'year' => '', 'count' => 0, 'favs' => 0, 'mtime' => 0, 'score' => 0,
					'ids' => [], 'pins' => []];
			}
			$a = &$albums[$k];
			$a['count']++;
			$a['ids'][] = (int)$h['fileId'];   // its songs, and which are favourites (1.1.1.56)
			if (!empty($h['pinned'])) {
				$a['favs']++;   // the star on the album's cover: all, some (1.1.1.11)
				$a['pins'][] = (int)$h['fileId'];
			}
			$a['mtime'] = max($a['mtime'], $h['mtime']);
			$a['score'] = max($a['score'], $h['score']);
			if ($a['artist'] === '') {
				$a['artist'] = trim($sl[3]) !== '' ? trim($sl[3]) : trim($sl[1]);
			}
			if ($a['year'] === '') {
				$a['year'] = trim($sl[4]);
			}
			if ($a['rep']['thumb'] !== '@' && $h['thumb'] === '@') {
				$a['rep'] = $h;   // the cover comes from a song that has one
			}
			unset($a);
		}
		if ($az === 'album') {
			// "Album" without words (1.1.1.4): the albums A–Z
			uasort($albums, fn ($x, $y) => strnatcmp(self::alphaKey($x['name']), self::alphaKey($y['name']))
				?: strnatcasecmp($x['artist'], $y['artist']));
		} elseif ($az === 'artist') {
			// the artists A–Z, each one's albums by year, then by name
			uasort($albums, fn ($x, $y) => strnatcmp(self::alphaKey($x['artist']), self::alphaKey($y['artist']))
				?: strcmp($x['year'] === '' ? '9999' : $x['year'], $y['year'] === '' ? '9999' : $y['year'])
				?: strnatcasecmp($x['name'], $y['name']));
		} elseif ($sort === 'name' || $sort === 'name_desc') {
			uasort($albums, fn ($x, $y) => ($sort === 'name' ? 1 : -1) * strnatcasecmp($x['name'], $y['name']));
		}
		$out = [];
		foreach ($albums as $k => $a) {
			if ($a['rep']['thumb'] !== '@' && $this->coversOn && ($v = $this->covers->version((string)$k)) !== null) {
				$a['rep']['thumb'] = '@';
				$a['rep']['cover'] = 'o' . $v;
			}
			$out[] = array_merge($a['rep'], [
				// shown as "Artist · Album" (Jo 04.12.2026), the last line holds the year only
				'type' => 'album', 'mime' => '', 'name' => $a['name'],
				'title' => $a['artist'] !== '' ? $a['artist'] . ' · ' . $a['name'] : $a['name'],
				'mtime' => $a['mtime'], 'score' => $a['score'], 'pinned' => false, 'tags' => [], 'why' => null,
				'album' => ['key' => $k, 'artist' => $a['artist'], 'year' => $a['year'], 'count' => $a['count'], 'favs' => $a['favs'],
					'ids' => $a['ids'], 'pins' => $a['pins']],
			]);
		}
		return array_merge($out, $singles);
	}

	/**
	 * The songs of an album stand together in their order on the album (disc, track), where the
	 * album's first song stands in the chosen order – so the albums keep the search order among
	 * themselves (Jo 04.12.2026). An album is its name plus its album artist (or, without one, its
	 * folder); songs without an album and everything else stay where they are. An album's favourites
	 * keep their place in it; only with the filter "Favourites" they stay apart (at the top of the list).
	 */
	private function albumOrder(array $hits): array {
		$ids = [];
		foreach ($hits as $h) {
			if ($h['type'] === 'audio') {
				$ids[] = $h['fileId'];
			}
		}
		if (count($ids) < 2) {
			return $hits;
		}
		$texts = $this->store->contents($ids);
		$groups = [];
		$keyOf = [];
		$place = [];
		foreach ($hits as $i => $h) {
			if ($h['type'] !== 'audio') {
				continue;
			}
			$line = (string)($texts[$h['fileId']] ?? '');
			$k = self::albumKeyOf(AudioTags::slots($line), $h['path']);
			if ($k === null) {
				continue;
			}
			if ($this->pinFirst) {
				$k = ($h['pinned'] ? '1' : '0') . $k;   // "Favourites": they stay at the top of the list
			}
			$groups[$k][] = $i;
			$keyOf[$i] = $k;
			$place[$i] = AudioTags::place($line) ?: PHP_INT_MAX;   // unknown place: at the album's end
		}
		$out = [];
		$done = [];
		foreach ($hits as $i => $h) {
			$k = $keyOf[$i] ?? null;
			if ($k === null) {
				$out[] = $h;
				continue;
			}
			if (isset($done[$k])) {
				continue;
			}
			$done[$k] = true;
			$g = $groups[$k];
			// favourites stay at their place on the album (Jo 04.12.2026)
			usort($g, fn ($a, $b) => ($place[$a] <=> $place[$b]) ?: strnatcasecmp($hits[$a]['name'], $hits[$b]['name']));
			foreach ($g as $j) {
				$out[] = $hits[$j];
			}
		}
		return $out;
	}

	/**
	 * Kind of an index entry: a clip (made by "Collect") or what its MIME type says. A clip that
	 * shows a picture gets thumb '@': the list asks /api/thumb for a preview of its first picture.
	 */
	private function kindOf(array $d, string $path): array {
		if (($d['kind'] ?? '') === MailService::KIND) {
			return ['mail', null];   // an indexed mail (1.1.1.120)
		}
		if (($d['kind'] ?? '') !== 'clip') {
			$type = $this->typeOf((string)$d['mimetype'], (string)$d['name']);
			// music with a cover (1.1.0.66): '@' – the list asks /api/thumb for it
			return [$type, $type === 'audio' && ($d['thumb'] ?? '') === '@' ? '@' : null];
		}
		$t = trim((string)($d['thumb'] ?? ''));
		return ['clip', $t === '@' || preg_match('#^https?://#i', $t) ? $t : null];
	}

	/**
	 * The words of one hit that made it match, as they stand in its text ("heißt", "Häuser") –
	 * the search compares word stems, so the typed word alone ("heise", "haus") is not always
	 * found again in the text, and an opened file showed no mark at all. Same rules as
	 * IndexStore::matchTerms(): same stem, a stem that starts with the typed word, or – only for
	 * a word still being typed – a stem that starts with its stem.
	 *
	 * @param array<string, string[]> $qStems typed word => its stems
	 * @return string[]
	 */
	private function hitMarks(string $text, array $qStems): array {
		if ($qStems === [] || $text === '') {
			return [];
		}
		// Only words that could be a form of a search word need stemming (a long PDF holds tens of
		// thousands of different words; stemming them all took seconds): same first two letters,
		// umlauts folded ("häuser" may stem to "haus").
		$fold = fn (string $x): string => mb_substr(strtr($x, ['ä' => 'a', 'ö' => 'o', 'ü' => 'u', 'ß' => 'ss']), 0, 2, 'UTF-8');
		$heads = [];
		foreach ($qStems as $w => $stems) {
			foreach (array_merge([(string)$w], $stems) as $x) {
				$heads[$fold($x)] = true;
			}
		}
		// pick those words straight out of the text (no need to split all of it into words)
		$alts = [];
		foreach (array_keys($heads) as $h) {
			$alts[] = $h === 'ss' ? '(?:ss|ß)' : strtr(preg_quote((string)$h, '/'), ['a' => '[aä]', 'o' => '[oö]', 'u' => '[uü]']);
		}
		$cands = @preg_match_all('/(?<![\p{L}\p{N}])(?:' . implode('|', $alts) . ')[\p{L}\p{N}]*/iu', $text, $mm) ? $mm[0] : null;
		$words = $cands === null ? $this->tokenizer->words($text) : $this->tokenizer->words(implode(' ', array_unique($cands)));
		$out = [];
		foreach (array_unique($words) as $t) {
			$t = (string)$t;
			if (!isset($heads[$fold($t)])) {
				continue;
			}
			foreach ($this->tokenizer->stems($t) as $s) {
				foreach ($qStems as $w => $stems) {
					$w = (string)$w;   // PHP turns a number-like key ("2024") into an int
					$hit = in_array($s, $stems, true) || str_starts_with($s, $w) || str_starts_with($t, $w);
					if (!$hit) {
						foreach ($stems as $qs) {
							if (mb_strlen($qs, 'UTF-8') >= mb_strlen($w, 'UTF-8') && str_starts_with($s, $qs)) {
								$hit = true;
								break;
							}
						}
					}
					if ($hit) {
						$out[$t] = true;
						if (count($out) >= 30) {
							return array_map('strval', array_keys($out));
						}
						continue 3;
					}
				}
			}
		}
		return array_map('strval', array_keys($out));   // "2024" as a key became an int
	}

	public function typeOf(string $mime, string $name): string {
		if ($mime === 'httpd/unix-directory') {
			return 'folder';
		}
		foreach (['image', 'video', 'audio'] as $t) {
			if (str_starts_with($mime, $t . '/')) {
				return $t;
			}
		}
		// program files: MiniMark opens them with syntax colours (CodeTypes)
		if (CodeTypes::isCode($name)) {
			return 'code';
		}
		return match ($this->extractor->kindFor($mime, $name)) {
			'pdf' => 'pdf',
			'office' => 'office',
			'text', 'markdown', 'html' => 'text',
			'mail' => 'mail',
			default => str_contains($mime, 'msword') || str_contains($mime, 'ms-excel') || str_contains($mime, 'ms-powerpoint')
				? 'office' : 'other',
		};
	}

	/** @return string[] the kinds in a type filter ("image,video" → image, video) */
	public static function typeList(string $type): array {
		$out = [];
		foreach (array_map('trim', explode(',', $type)) as $k) {
			if (str_starts_with($k, '-')) {
				continue;   // a kind to leave out (hiddenList), not one to show
			}
			// "media" (1.1.0.18): pictures and videos as one choice in the filter
			foreach ($k === 'media' ? ['image', 'video'] : [$k] as $x) {
				if ($x !== '') {
					$out[] = $x;
				}
			}
		}
		return array_values(array_unique($out));
	}

	/**
	 * Kinds to leave out (1.1.2.28, Jo: the mail button with three states – show only, hide, off):
	 * "-mail" in the type. @return string[]
	 */
	public static function hiddenList(string $type): array {
		$out = [];
		foreach (array_map('trim', explode(',', $type)) as $k) {
			if (str_starts_with($k, '-') && strlen($k) > 1) {
				$out[] = substr($k, 1);
			}
		}
		return array_values(array_unique($out));
	}

	/**
	 * Left out by a filter button in its third state (1.1.2.29, Jo: for every kind): a kind of file,
	 * or one of the conditions favourites, OCR ("Not read" has no third state since 1.1.8.29).
	 */
	private function isHidden(string $type, array $d, int $fileId): bool {
		foreach ($this->hidden as $h) {
			if ($h === $type || ($h === 'media' && ($type === 'image' || $type === 'video'))) {
				return true;
			}
			if ($h === 'pinned' && isset($this->pinned[$fileId])) {
				return true;
			}
			if ($h === 'ocr' && isset($this->ocrIds()[$fileId])) {
				return true;
			}
		}
		return false;
	}

	private function passes(array $p, string $type, string $path, array $d, array $words = [], array $phrases = []): bool {
		// Type: one kind or several, comma separated ("image,video"). "names" is a condition of
		// its own (the NAME must match) and combines with kinds: "names,pdf" = PDFs by name.
		$kinds = self::typeList((string)($p['type'] ?? ''));
		$byName = in_array('names', $kinds, true);
		// "unread": mails not yet read in the mailbox (1.1.8.23; 1.1.8.25, Jo: only for mails – a choice
		// of "E-mail"); other kinds chosen beside it stay as they are, alone it means the mails only
		if (in_array('unread', $kinds, true)) {
			if ($type === 'mail') {
				if (!isset($this->unseenMails()[(int)($d['file_id'] ?? 0)])) {
					return false;
				}
			} elseif (array_diff($kinds, ['names', 'unread', 'pinned', 'ocr']) === []) {
				return false;
			}
		}
		// "pinned": only what the user pinned – a condition too, combines with every kind
		if (in_array('pinned', $kinds, true) && !isset($this->pinned[(int)($d['file_id'] ?? 0)])) {
			return false;
		}
		// "ocr": PDFs that went through text recognition (1.1.1.106) – a condition too
		if (in_array('ocr', $kinds, true) && !isset($this->ocrIds()[(int)($d['file_id'] ?? 0)])) {
			return false;
		}
		$kinds = array_values(array_diff($kinds, ['names', 'unread', 'pinned', 'ocr']));
		if ($kinds !== [] && !in_array($type, $kinds, true)) {
			return false;
		}
		if ($byName) {
			// Files whose NAME matches every word and phrase (content does not count).
			if ($type === 'folder' || !$this->nameMatchesAny((string)$d['name'], $words)) {
				return false;
			}
			foreach ($phrases as $ph) {
				if (!preg_match($this->phraseRegex($ph), (string)$d['name'])) {
					return false;
				}
			}
		}
		// file endings typed as ext:docx (1.1.1.99)
		if (!empty($p['ext'])) {
			if ($type === 'folder' || !in_array(mb_strtolower(pathinfo((string)$d['name'], PATHINFO_EXTENSION), 'UTF-8'), (array)$p['ext'], true)) {
				return false;
			}
		}
		$folder = trim((string)($p['folder'] ?? ''));
		if ($folder !== '') {
			$folder = '/' . trim($folder, '/') . '/';
			if (mb_stripos($path, $folder, 0, 'UTF-8') !== 0) {
				return false;
			}
		}
		$tag = trim((string)($p['tag'] ?? ''));
		if ($tag !== '') {
			$tags = array_map(fn ($x) => mb_strtolower(trim($x), 'UTF-8'), explode(',', (string)$d['tags']));
			if (!in_array(mb_strtolower($tag, 'UTF-8'), $tags, true)) {
				return false;
			}
		}
		$from = $this->day((string)($p['from'] ?? ''), false);
		if ($from !== null && (int)$d['mtime'] < $from) {
			return false;
		}
		$to = $this->day((string)($p['to'] ?? ''), true);
		if ($to !== null && (int)$d['mtime'] > $to) {
			return false;
		}
		return true;
	}

	private function day(string $s, bool $endOfDay): ?int {
		// "@<seconds>": a moment the app worked out in the user's own time (1.1.8.22: last 24 h, today, this week …)
		if (preg_match('/^@(\d{1,12})$/', $s, $m)) {
			return (int)$m[1];
		}
		if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) {
			return null;
		}
		$t = strtotime($s . ($endOfDay ? ' 23:59:59' : ' 00:00:00'));
		return $t === false ? null : $t;
	}

	/** How many hits (best first) get their contents checked for the word as typed. */
	private const LITERAL_CHECK = 300;

	/**
	 * "Best match": hits that contain the words as typed (or longer forms: "Foreigner" →
	 * "Foreigners") come before hits that only share the word stem ("Foreign"). Name, title
	 * and path are checked for all hits, the contents for the best LITERAL_CHECK of the rest.
	 * Within each group the score order stays. A tag counts as written in the file (#11, 1.2.4.20, Jo:
	 * English clips tagged "Bergtour" have the word only as a tag – they fell behind every magazine
	 * with it in the text, though their tag had put them first).
	 */
	private function literalFirst(array $hits, array $words): array {
		$words = array_values(array_filter($words, fn ($w) => strpbrk($w, '*?') === false));
		if ($words === [] || count($hits) < 2) {
			return $hits;
		}
		$res = array_map(fn ($w) => '/(?<![\p{L}\p{N}])' . preg_quote($w, '/') . '/iu', $words);
		$has = function (string $text) use ($res): bool {
			foreach ($res as $re) {
				if (!preg_match($re, $text)) {
					return false;
				}
			}
			return true;
		};
		$open = [];
		foreach ($hits as $i => $h) {
			$hits[$i]['_lit'] = $has($h['name'] . "\n" . ($h['title'] ?? '') . "\n" . $h['path'] . "\n" . implode("\n", (array)($h['tags'] ?? []))) ? 1 : 0;
			if (!$hits[$i]['_lit'] && count($open) < self::LITERAL_CHECK) {
				$open[$h['fileId']] = $i;
			}
		}
		$this->timing['n_lit'] = count($open);
		// the word lists of long texts (1.1.0.50) give the same answer for words of letters and
		// digits; a word with other characters ("e-mail", "v1.1") is looked for in the texts
		$whole = false;
		foreach ($words as $w) {
			if (preg_match('/[^\p{L}\p{N}]/u', $w)) {
				$whole = true;
			}
		}
		foreach (array_chunk(array_keys($open), 100) as $chunk) {
			$texts = $this->store->literalTexts($chunk, $whole);
			$this->timing['kb_lit'] = ($this->timing['kb_lit'] ?? 0) + round(array_sum(array_map('strlen', $texts)) / 1024);
			foreach ($texts as $id => $content) {
				if ($content !== null && $content !== '' && $has((string)$content)) {
					$hits[$open[$id]]['_lit'] = 1;
				}
			}
		}
		// Stable: literal hits first, otherwise the score order as it was.
		$order = array_keys($hits);
		usort($order, fn ($a, $b) => ($hits[$b]['_lit'] <=> $hits[$a]['_lit']) ?: ($a <=> $b));
		$out = [];
		foreach ($order as $i) {
			unset($hits[$i]['_lit']);
			$out[] = $hits[$i];
		}
		return $out;
	}

	/** Added to the score of a file tagged with a searched word: more than any other file can reach. */
	public const TAG_FIRST = 1000000;

	/**
	 * "Best match": a file tagged with a word searched for stands before every file without that tag –
	 * a tag is the user's own filing (#11, Jo: searching a tag showed only "Musterheft"
	 * magazines – their title, headings and text, doubled for a magazine opened often, came to more
	 * than a tag's weight). Among themselves the tagged files keep their order by score.
	 *
	 * @param array<int,int> $scores
	 * @param array<int,string> $tags file id => its tags (only files with tags)
	 * @param string[] $words the words searched for
	 * @return array<int,int>
	 */
	/**
	 * Entries of a type named in the query first (1.2.6.37): × 5, and × 3 more when one of the other words is
	 * (part of) the sender's name.
	 * @param array<int,array{0:string,1:string}> $cls
	 * @param array<string,list<string>> $typeWords type => the words naming it
	 */
	public static function typesFirst(array $scores, array $cls, array $typeWords, array $plain): array {
		$tw = array_merge(...array_values($typeWords ?: [[]]));
		$others = array_values(array_filter(array_map(fn ($w) => mb_strtolower(trim($w, "\"'"), 'UTF-8'), $plain),
			fn ($w) => mb_strlen($w, 'UTF-8') >= 3 && !in_array($w, $tw, true)));
		foreach ($scores as $id => $s) {
			if (!isset($cls[$id])) {
				continue;
			}
			[$type, $sender] = $cls[$id];
			$f = isset($typeWords[$type]) ? 5 : 1;
			$sl = mb_strtolower($sender, 'UTF-8');
			if ($sl !== '') {
				foreach ($others as $w) {
					if (preg_match('/(^|[^\p{L}])' . preg_quote($w, '/') . '/u', $sl)) {
						$f *= 3;
						break;
					}
				}
			}
			$scores[$id] = (int)round(max(1, $s) * $f);
		}
		return $scores;
	}

	/** Entries whose subject holds every word searched for: twice their score (1.2.6.45). */
	public static function subjectFirst(array $scores, array $subjects, array $words, Tokenizer $tok): array {
		$words = array_values(array_filter($words, fn ($w) => strpbrk($w, '*?') === false));
		if ($subjects === [] || $words === []) {
			return $scores;
		}
		$want = [];
		foreach ($words as $w) {
			$want[] = array_flip($tok->searchStems(mb_strtolower($w)));
		}
		foreach ($subjects as $id => $sub) {
			if (!isset($scores[$id])) {
				continue;
			}
			$have = $tok->stemCounts(mb_strtolower($sub));
			$all = true;
			foreach ($want as $st) {
				if (array_intersect_key($have, $st) === []) {
					$all = false;
					break;
				}
			}
			if ($all) {
				$scores[$id] = (int)round(max(1, $scores[$id]) * 2);
			}
		}
		return $scores;
	}

	public static function tagsFirst(array $scores, array $tags, array $words, Tokenizer $tok): array {
		if ($tags === [] || $words === []) {
			return $scores;
		}
		$want = [];
		foreach ($words as $w) {
			foreach ($tok->searchStems(mb_strtolower($w)) as $st) {
				$want[$st] = true;
			}
		}
		foreach ($tags as $id => $t) {
			if (isset($scores[$id]) && array_intersect_key($tok->stemCounts(str_replace(',', ' ', $t)), $want) !== []) {
				$scores[$id] += self::TAG_FIRST;
			}
		}
		return $scores;
	}

	/**
	 * Files with every one of these words (exact stems full, a word still being typed half) – the plain
	 * word search. @return array<int,int>
	 */
	/**
	 * The files holding every phrase, pattern and word (phrases still checked word for word later).
	 * @return array<int,int> file id → score
	 */
	private function candidates(array $phrases, array $patterns, array $words): array {
		$scores = null;
		// Phrases: first narrow down by their words, the exact order is checked further below.
		foreach ($phrases as $ph) {
			$phScores = $this->phraseCandidates($ph);
			$scores = $scores === null ? $phScores : $this->intersect($scores, $phScores);
			if ($scores === []) {
				break;
			}
		}
		// Wildcard terms (each narrows the candidates like a word does).
		foreach ($scores === [] ? [] : $patterns as $pat) {
			$patScores = $this->patternScores($pat);
			$scores = $scores === null ? $patScores : $this->intersect($scores, $patScores);
			if ($scores === []) {
				break;
			}
		}
		// no words beside phrases or patterns: nothing to narrow (1.2.6.8 – an empty word list emptied
		// the list: "v1_2_6_6" alone, and a phrase in quotes alone since 1.2.6.3)
		if ($scores !== [] && $words !== []) {
			$ws = $this->wordScores($words);
			$scores = $scores === null ? $ws : $this->intersect($scores, $ws);
		}
		return $this->withVariants($scores ?? [], count($words));
	}

	private function wordScores(array $words): array {
		$scores = null;
		foreach ($words as $word) {
			$m = $this->matchWord($word);
			if ($m['exact'] === [] && $m['prefix'] === []) {
				return [];
			}
			$wordScores = $this->store->postings($m['exact']);
			foreach ($this->store->postings($m['prefix']) as $f => $w) {
				// Prefix matches count half, exact stems rank first.
				$wordScores[$f] = max($wordScores[$f] ?? 0, intdiv($w, 2) + 1);
			}
			$scores = $scores === null ? $wordScores : $this->intersect($scores, $wordScores);
			if ($scores === []) {
				return [];
			}
		}
		return $scores ?? [];
	}

	/**
	 * Words close to each other score higher (1.2.6.4, Jo: "Fundus todo" came after files where "Fundus"
	 * stood alone – the nearer the words, the higher). For the best 300 hits the shortest stretch of the
	 * name, title and text holding every searched word is found – counted in the text as written, small
	 * words included ("Flug zum Platz": one word between). The words as typed and each variant count
	 * ("to do" → "todo" next to "Fundus"). Only files nearSet() finds close (1.2.6.5): right next to each other
	 * ×3, else ×2.
	 */
	private function closeFirst(array $scores, array $words): array {
		arsort($scores);
		$top = array_slice(array_keys($scores), 0, 300);
		$lists = [$words];
		foreach ($this->variants as $v) {
			$lists[] = $v['words'];
		}
		$stems = [];
		foreach ($lists as $l) {
			foreach ($l as $w) {
				$stems[$w] ??= $this->tokenizer->searchStems($w);
			}
		}
		$hit = function (string $tok, string $w) use ($stems): bool {
			if (str_starts_with($tok, $w)) {
				return true;
			}
			foreach ($stems[$w] as $st) {
				if ($st !== '' && str_starts_with($tok, $st)) {
					return true;
				}
			}
			return false;
		};
		// only files where the words as typed stand close (nearSet: no lone "do" of a shell script, 1.2.6.5)
		$near = $this->nearSet($top, $words);
		foreach (array_chunk(array_keys($near), 100) as $chunk) {
			$docs = $this->store->docs($chunk);
			$texts = $this->store->contents($chunk);
			foreach ($chunk as $id) {
				$d = $docs[$id] ?? [];
				$best = PHP_INT_MAX;
				foreach ([(string)($d['name'] ?? '') . ' ' . (string)($d['title'] ?? ''), mb_substr((string)($texts[$id] ?? ''), 0, 200000, 'UTF-8')] as $text) {
					// every word of the text keeps its place, small words included
					$toks = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [];
					foreach ($lists as $list) {
						$best = min($best, self::nearest($toks, $list, $hit));
						if ($best <= 0) {
							break 2;
						}
					}
				}
				$f = $best <= 0 ? 3.0 : 2.0;   // close (nearSet): right next to each other ×3, else ×2
				if ($f > 1.0) {
					$scores[$id] = (int)round($scores[$id] * $f);
				}
			}
		}
		return $scores;
	}

	/**
	 * The files where the searched words stand close together (1.2.6.5): the words as typed – small ones
	 * like "to" included, so "Fundus to do" never counts a lone "do" (a shell script's "; do") – in this
	 * order or, for two, the other way round, with at most 3 words between each; or a variant: two typed
	 * words written as one ("todo"), one typed word as two right next to each other ("to do"). In name,
	 * title or text (its first 200 000 characters). @return array<int, int> 2: close in the name or title,
	 * 1: in the text only (1.2.6.11); with $namesOnly the name and title only
	 */
	private function nearSet(array $ids, array $words, bool $namesOnly = false): array {
		$res = $this->nearRegexes($words);
		if ($res === []) {
			return [];
		}
		$out = [];
		$found = function (string $hay) use ($res): bool {
			foreach ($res as $re) {
				if (@preg_match($re, $hay) === 1) {
					return true;
				}
			}
			return false;
		};
		foreach (array_chunk($ids, 100) as $chunk) {
			$docs = $this->store->docs($chunk);
			$texts = $namesOnly ? [] : $this->store->contents($chunk);
			foreach ($chunk as $id) {
				$d = $docs[$id] ?? [];
				// the file name without its ending, camelCase and "_" apart ("Fundus_todo.md", "FundusTodo")
				$name = (string)preg_replace('/(\p{Ll})(\p{Lu})/u', '$1 $2', pathinfo((string)($d['name'] ?? ''), PATHINFO_FILENAME));
				if ($found(str_replace('_', ' ', $name) . "\n" . (string)($d['title'] ?? ''))) {
					$out[$id] = 2;
				} elseif (!$namesOnly && $found(mb_substr((string)($texts[$id] ?? ''), 0, 200000, 'UTF-8'))) {
					$out[$id] = 1;
				}
			}
		}
		return $out;
	}

	/**
	 * The patterns for "the typed words close together" (1.2.6.5; one door since 1.2.6.17 – nearSet ranks
	 * with them, snippet() shows where they match): the words as typed as units (a stopword goes with the
	 * word after it), at most 3 words between, two units also the other way round; two typed words written
	 * as one; one typed word as its two parts next to each other. Empty with fewer than two typed words.
	 * @param string[] $words the search words (used when the typed words are not known)
	 * @param int $gapMax words allowed between two units (0: right next to each other)
	 * @param ?bool $typedOnly true: only the words as typed, false: only the variants, null: both
	 * @return string[] regular expressions
	 */
	private function nearRegexes(array $words, int $gapMax = 3, ?bool $typedOnly = null): array {
		$typed = $this->typed !== [] ? $this->typed : $words;
		if (count($typed) < 2) {
			return [];
		}
		$q = fn (string $w): string => preg_quote($w, '/');
		$small = fn (string $w): bool => $this->tokenizer->words($w) === [] || mb_strlen($w, 'UTF-8') <= 3;
		// one typed word: itself or one of its stems and what follows ("Rechnung" → "Rechnungen"); a small
		// word ("to", "do") only as itself
		$word = function (string $w) use ($q, $small): string {
			if ($small($w)) {
				return '(?<![\\p{L}\\p{N}])' . $q($w) . '(?![\\p{L}\\p{N}])';
			}
			$alts = array_unique(array_filter(array_merge($this->tokenizer->spellings($w), $this->tokenizer->searchStems($w)), fn ($x) => $x !== ''));
			return '(?<![\\p{L}\\p{N}])(?:' . implode('|', array_map($q, $alts)) . ')[\\p{L}\\p{N}]*';
		};
		// the typed words as units: a stopword goes with the word after it ("to do" is one unit)
		$units = function (array $toks) use ($word): array {
			$u = [];
			for ($i = 0, $n = count($toks); $i < $n; $i++) {
				if ($this->tokenizer->words($toks[$i]) === [] && $i + 1 < $n) {
					$u[] = $word($toks[$i]) . '[^\\p{L}\\p{N}]+' . $word($toks[$i + 1]);
					$i++;
				} else {
					$u[] = $word($toks[$i]);
				}
			}
			return $u;
		};
		$gap = '(?:[^\\p{L}\\p{N}]+[\\p{L}\\p{N}]+){0,' . $gapMax . '}[^\\p{L}\\p{N}]+';
		$seqs = [$units($typed)];
		// two typed words written as one
		for ($i = 0; $i + 1 < count($typed); $i++) {
			$t = $typed;
			array_splice($t, $i, 2, [$typed[$i] . $typed[$i + 1]]);
			$seqs[] = $units($t);
		}
		// one typed word as two, right next to each other (the split variants found in the index)
		foreach ($this->variants as $v) {
			if ($v['phrase'] === null) {
				continue;
			}
			[$a, $b] = explode(' ', $v['phrase'], 2);
			$k = array_search($a . $b, $typed, true);
			if ($k !== false) {
				$t = $typed;
				array_splice($t, $k, 1, ['qqsplitqq']);   // its place, filled below
				$u = $units($t);
				foreach ($u as $j => $x) {
					if (str_contains($x, 'qqsplitqq')) {
						$u[$j] = '(?<![\\p{L}\\p{N}])' . $q($a) . '[^\\p{L}\\p{N}]+' . $q($b) . '(?![\\p{L}\\p{N}])';
					}
				}
				$seqs[] = $u;
			}
		}
		$res = [];
		foreach ($seqs as $k => $u) {
			if ($typedOnly !== null && ($k === 0) !== $typedOnly) {
				continue;
			}
			if (count($u) === 1) {
				$res[] = '/' . $u[0] . '/iu';   // all typed words in one word
				continue;
			}
			$res[] = '/' . implode($gap, $u) . '/iu';
			if (count($u) === 2 && $gapMax > 0) {
				$res[] = '/' . $u[1] . $gap . $u[0] . '/iu';   // the other way round too (not for "right next to each other")
			}
		}
		return $res;
	}

	/**
	 * How many other words stand in the shortest stretch of $toks holding every word of $list (0: right
	 * next to each other; one word alone: 0 when it is there); PHP_INT_MAX: not all there.
	 */
	private static function nearest(array $toks, array $list, callable $hit): int {
		$n = count($list);
		$pos = [];
		foreach ($toks as $i => $t) {
			foreach ($list as $k => $w) {
				if ($hit($t, $w)) {
					$pos[] = [$i, $k];
					break;   // one word of the text stands for one searched word
				}
			}
		}
		$best = PHP_INT_MAX;
		$need = [];
		$have = 0;
		$l = 0;
		for ($r = 0, $m = count($pos); $r < $m; $r++) {
			$k = $pos[$r][1];
			$need[$k] = ($need[$k] ?? 0) + 1;
			if ($need[$k] === 1) {
				$have++;
			}
			while ($have === $n) {
				$best = min($best, $pos[$r][0] - $pos[$l][0] - ($n - 1));
				$kl = $pos[$l][1];
				if (--$need[$kl] === 0) {
					$have--;
				}
				$l++;
			}
		}
		return $best;
	}

	/** The hits of the word variants (1.2.6.3) join the hits of the words as typed. */
	private function withVariants(array $scores, int $typed): array {
		foreach ($this->variants as $v) {
			$vs = $this->wordScores($v['words']);
			if ($vs !== [] && $v['phrase'] !== null) {
				// a word split in two: the two parts next to each other ("todo" → "to do")
				$vs = count($vs) > 3000 ? [] : $this->keepPhraseHits($vs, $this->store->docs(array_keys($vs)), [$v['phrase']]);
			}
			// as many words as typed count (two words written together are one word in the text, 1.2.6.4);
			// a word split in two stays a little behind the word as typed
			$k = max(1, $typed) / max(1, count($v['words'])) * ($v['phrase'] !== null ? 0.8 : 1.0);
			foreach ($vs as $f => $w) {
				$scores[$f] = max($scores[$f] ?? 0, (int)round($w * $k));
			}
		}
		return $scores;
	}

	/**
	 * The search's word variants (1.2.6.3, Jo): two words typed next to each other also written together
	 * ("to do" → "todo", "E Mail" → "email" – also with a stopword like "to", which the plain search drops),
	 * and a typed word also as two words next to each other ("todo" → "to do", "Flugplatz" → "Flug platz")
	 * when both parts are index words (or stopwords). At most 6, so a search stays quick.
	 * @param string[] $plain the typed terms; @param string[] $words their words
	 * @return array<int, array{words: string[], phrase: ?string}>
	 */
	private function wordVariants(array $plain, array $words): array {
		$raw = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower(implode(' ', $plain), 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$this->typed = $raw;   // for nearSet: the words as typed, small ones included
		$out = [];
		$seen = [implode(' ', $words) => true];
		// together
		for ($i = 0; $i + 1 < count($raw); $i++) {
			$joined = $raw[$i] . $raw[$i + 1];
			if (mb_strlen($joined, 'UTF-8') < 3 || preg_match('/^\p{N}+$/u', $joined)) {
				continue;
			}
			$list = $raw;
			array_splice($list, $i, 2, [$joined]);
			$w = array_values(array_unique($this->tokenizer->words(implode(' ', $list))));
			if ($w !== [] && !isset($seen[implode(' ', $w)])) {
				$seen[implode(' ', $w)] = true;
				$out[] = ['words' => $w, 'phrase' => null];
			}
		}
		// apart: which parts are index words – one query for all
		$splits = [];
		$stems = [];
		foreach ($words as $k => $word) {
			$len = mb_strlen($word, 'UTF-8');
			if ($len < 4 || $len > 30 || preg_match('/\p{N}/u', $word)) {
				continue;
			}
			for ($i = 2; $i <= $len - 2; $i++) {
				$a = mb_substr($word, 0, $i, 'UTF-8');
				$b = mb_substr($word, $i, null, 'UTF-8');
				$splits[] = [$k, $a, $b];
				$stems[] = $this->tokenizer->stem($a);
				$stems[] = $this->tokenizer->stem($b);
			}
		}
		$known = $this->store->knownTerms($stems);
		foreach ($splits as [$k, $a, $b]) {
			if (count($out) >= 6) {
				break;
			}
			$stopA = $this->tokenizer->words($a) === [];
			$stopB = $this->tokenizer->words($b) === [];
			$okA = $stopA || isset($known[$this->tokenizer->stem($a)]);
			$okB = $stopB || isset($known[$this->tokenizer->stem($b)]);
			if (!$okA || !$okB || ($stopA && $stopB)) {
				continue;
			}
			$list = $words;
			array_splice($list, $k, 1, array_merge($stopA ? [] : [$a], $stopB ? [] : [$b]));
			$w = array_values(array_unique($list));
			$key = implode(' ', $w) . '|' . $a . ' ' . $b;
			if (!isset($seen[$key])) {
				$seen[$key] = true;
				$out[] = ['words' => $w, 'phrase' => $a . ' ' . $b];
			}
		}
		return array_slice($out, 0, 6);
	}

	/**
	 * Term ids for a search word: exact for any of its stems (German, English),
	 * prefix for longer stems starting with the word or a stem.
	 *
	 * @return array{exact:int[],prefix:int[]}
	 */
	private function matchWord(string $word): array {
		$exact = [];
		$prefix = [];
		foreach ($this->tokenizer->searchStems($word) as $stem) {
			$m = $this->store->matchTerms($stem, $word);
			array_push($exact, ...$m['exact']);
			array_push($prefix, ...$m['prefix']);
		}
		$exact = array_values(array_unique($exact));
		return ['exact' => $exact, 'prefix' => array_values(array_diff(array_unique($prefix), $exact))];
	}

	/** nameMatches() for the words as typed or one of their variants (1.2.6.3). */
	private function nameMatchesAny(string $name, array $words): bool {
		if ($this->nameMatches($name, $words)) {
			return true;
		}
		foreach ($this->variants as $v) {
			if ($this->nameMatches($name, $v['words'])) {
				return true;
			}
		}
		return false;
	}

	/** True if every word (or one of its stems) starts a word of the name. */
	public function nameMatches(string $name, array $words): bool {
		if ($words === []) {
			return true;
		}
		$n = preg_replace('/(\p{Ll})(\p{Lu})/u', '$1 $2', $name) ?? $name;
		$parts = $this->tokenizer->words($n);
		$stems = [];
		foreach ($parts as $p) {
			array_push($stems, ...$this->tokenizer->stems($p));
		}
		foreach ($words as $w) {
			if (strpbrk($w, '*?') !== false) {
				$whole = (bool)preg_match('/[^\p{L}\p{N}*?]/u', $w);
				if (!preg_match($this->globToRegex($w, $whole), $whole ? $name : $n)) {
					return false;
				}
				continue;
			}
			$hit = false;
			$needles = array_merge($this->tokenizer->spellings($w), $this->tokenizer->searchStems($w));
			foreach (array_merge($parts, $stems) as $x) {
				foreach ($needles as $nd) {
					if (str_starts_with($x, $nd)) {
						$hit = true;
						break 2;
					}
				}
			}
			if (!$hit) {
				return false;
			}
		}
		return true;
	}

	/** Text around the first match, about 250 characters. */
	public function snippet(string $content, array $words, array $phrases = [], array $near = [], array $varPhrases = []): string {
		if ($content === '') {
			return '';
		}
		// Search words always as text: a number-like word ("2024") may arrive as an int
		$words = array_map('strval', $words);
		$phrases = array_map('strval', $phrases);
		$pos = null;
		// the typed words close together (1.2.6.17, Jo: "fundus to do" showed the start of the file, not the
		// place where the words stand together) – after a phrase in quotes, before the single words; the
		// earliest such place (the same patterns as the ranking, nearRegexes)
		// $near: groups of patterns, closest first – the first group that matches decides
		if ($phrases === [] && $near !== []) {
			// the first 100 000 characters: a long text with a word on every line costs ~3 ms per pattern there
			$hay = mb_substr($content, 0, 100000, 'UTF-8');
			foreach ($near as $group) {
				foreach ((array)$group as $re) {
					if (@preg_match($re, $hay, $m, PREG_OFFSET_CAPTURE) === 1) {
						$p = mb_strlen(substr($hay, 0, $m[0][1]), 'UTF-8');
						if ($pos === null || $p < $pos) {
							$pos = $p;
						}
					}
				}
				if ($pos !== null) {
					$words = [];
					break;
				}
			}
		}
		if ($pos === null) {
			$phrases = array_merge($phrases, array_map('strval', $varPhrases));
		}
		foreach ($phrases as $ph) {
			if (preg_match($this->phraseRegex($ph), $content, $m, PREG_OFFSET_CAPTURE)) {
				$p = mb_strlen(substr($content, 0, $m[0][1]), 'UTF-8');
				if ($pos === null || $p < $pos) {
					$pos = $p;
				}
			}
		}
		if ($pos !== null) {
			$words = [];   // the phrase is what the excerpt should show
		}
		$needles = [];
		foreach ($words as $w) {
			if (strpbrk($w, '*?') !== false) {
				if (preg_match($this->globToRegex($w, false), $content, $m, PREG_OFFSET_CAPTURE) && $m[0][0] !== '') {
					$p = mb_strlen(substr($content, 0, $m[0][1]), 'UTF-8');
					if ($pos === null || $p < $pos) {
						$pos = $p;
					}
				}
				continue;
			}
			foreach (array_merge($this->tokenizer->spellings($w), $this->tokenizer->searchStems($w)) as $needle) {
				if (mb_strlen($needle, 'UTF-8') >= 2) {
					$needles[] = preg_quote($needle, '/');
				}
			}
		}
		// all words at once: the earliest place any of them occurs (one pass over the text instead of
		// one case-folding pass per word – long PDFs took seconds)
		$found = $needles === [] ? 0 : @preg_match('/' . implode('|', array_unique($needles)) . '/iu', $content, $m, PREG_OFFSET_CAPTURE);
		if ($found === 1) {
			$p = mb_strlen(substr($content, 0, $m[0][1]), 'UTF-8');
			if ($pos === null || $p < $pos) {
				$pos = $p;
			}
		} elseif ($found === false) {
			// not valid UTF-8 (the pattern refuses it): word by word as before
			foreach ($needles as $needle) {
				$p = mb_stripos($content, stripslashes($needle), 0, 'UTF-8');
				if ($p !== false && ($pos === null || $p < $pos)) {
					$pos = $p;
				}
			}
		}
		$len = mb_strlen($content, 'UTF-8');
		$start = $pos === null ? 0 : max(0, $pos - 80);
		$s = mb_substr($content, $start, 260, 'UTF-8');
		$s = preg_replace('/\s+/u', ' ', $s) ?? $s;
		if ($start > 0) {
			$s = '…' . preg_replace('/^\S*\s/u', '', $s, 1);
		}
		if ($start + 260 < $len) {
			$s = preg_replace('/\s\S*$/u', '', $s, 1) . '…';
		}
		return trim($s);
	}

	/**
	 * PDFs of the page with an OCR result (1.1.1.79, Jo's "3"): 'ocr' = {s: done, t} or {s: failed, why};
	 * the list shows "OCR" (failed: in red), the viewer "OCR <date>". One small query for the page's PDFs.
	 */
	private function ocrMark(array $page): array {
		$page = $this->dropGone($page);
		$ids = [];
		foreach ($page as $h) {
			if (($h['mime'] ?? '') === 'application/pdf' && (int)($h['fileId'] ?? 0) > 0) {
				$ids[] = (int)$h['fileId'];
			}
		}
		if ($ids === []) {
			return $page;
		}
		$map = \OCP\Server::get(OcrService::class)->stateMap($ids);
		foreach ($page as &$h) {
			if (isset($map[(int)($h['fileId'] ?? 0)])) {
				$h['ocr'] = $map[(int)$h['fileId']];
			}
		}
		unset($h);
		return $page;
	}

	/**
	 * Entries of the page whose file is gone (1.1.2.16, Jo: a clip deleted in Files stayed in the list,
	 * not to be opened, also after a refresh): not in Nextcloud's file list any more, or in the trash
	 * bin. They leave the index at once and are not shown. One query for the page; mails, albums and
	 * entries of other storages (group folders, external) are left as they are.
	 */
	private function dropGone(array $page): array {
		$ids = [];
		foreach ($page as $h) {
			$id = (int)($h['fileId'] ?? 0);
			if ($id > 0 && !MailService::isMail($id) && ($h['type'] ?? '') !== 'album') {
				$ids[] = $id;
			}
		}
		if ($ids === []) {
			return $page;
		}
		try {
			$db = \OCP\Server::get(\OCP\IDBConnection::class);
			$qb = $db->getQueryBuilder();
			$qb->select('fileid', 'path')->from('filecache')
				->where($qb->expr()->in('fileid', $qb->createNamedParameter($ids, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT_ARRAY)));
			$found = [];
			$res = $qb->executeQuery();
			while ($row = $res->fetch()) {
				$found[(int)$row['fileid']] = (string)$row['path'];
			}
			$res->closeCursor();
		} catch (\Throwable $e) {
			return $page;   // as it is; opening still finds out
		}
		$gone = [];
		foreach ($ids as $id) {
			if (!isset($found[$id]) || str_starts_with($found[$id], 'files_trashbin/')) {
				$gone[] = $id;
			}
		}
		if ($gone === []) {
			return $page;
		}
		$this->store->removeDocs($gone);
		$gone = array_flip($gone);
		return array_values(array_filter($page, fn ($h) => !isset($gone[(int)($h['fileId'] ?? 0)])));
	}
}
