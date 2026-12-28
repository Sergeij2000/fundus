<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\Http\Client\IClientService;
use OCP\IConfig;
use Psr\Log\LoggerInterface;

/**
 * Covers from the internet for albums without one in their files (1.1.1.8, Jo): MusicBrainz finds
 * the album by its name and artist, the Cover Art Archive has its front picture. Off unless the
 * user switches it on (account dialog); sent are the album's name and artist and nothing else –
 * plus a User-Agent naming the app and a contact, which MusicBrainz requires. At most one request
 * per second to MusicBrainz (its rule), in the background job.
 *
 * Only clear matches are taken: the album's name and its artist must both be the same (case,
 * accents and signs aside). The pictures are kept in Fundus' app data, the user's files stay as
 * they are. A cover can be removed in the player; that album is then never asked for again.
 *
 * State per album (album key as in the search, hashed): ok (a picture, with its time), miss (no
 * clear match or no picture – asked again after RETRY_DAYS), off (removed by the user).
 */
class OnlineCovers {
	private const MB = 'https://musicbrainz.org/ws/2/release/';
	private const CAA = 'https://coverartarchive.org/';
	private const RETRY_DAYS = 30;
	private const KEY = 'covers_online';
	private const LATER = "\0later";
	/**
	 * Marks a miss of the current search (1.1.1.26: samplers and cleaned titles). Misses with an older
	 * mark ('all' of 1.1.1.25, none before) are asked again once.
	 */
	private const ALL = 'all3';   // 1.1.1.34: the loose second search – all misses once more
	/** MusicBrainz' special artist for compilations ("Various Artists"). */
	private const MB_VA = '89ad4ac3-39f7-470e-963a-56509c546377';
	/** Names a compilation goes by in tags and in the services (compared normalised). */
	private const VA_NAMES = ['various', 'variousartist', 'variousartists', 'va', 'diverse', 'diverseinterpreten',
		'diversekunstler', 'verschiedene', 'verschiedeneinterpreten', 'verschiedenekunstler', 'sampler',
		'unknownartist', 'compilation', 'artistesdivers', 'variosartistas', 'artistivari', 'variousinterprets'];

	private ?array $state = null;
	/** The closest answer of a service when none fitted (1.1.1.34): shown under a miss. */
	private string $hint = '';
	private int $hintN = 0;
	/** The hint's picture (1.1.1.55): [service, url] – taken over by hand (take). */
	private array $hintPic = [];
	/** @var array<string, float> the last request to each service (without a lock file) */
	private array $lastAt = [];

	public function __construct(
		private IClientService $http,
		private IRootFolder $root,
		private IConfig $config,
		private IndexStore $store,
		private LoggerInterface $logger,
		private ?NetPolicy $net = null,
	) {
		$this->net ??= new NetPolicy($config);
	}

	/** May covers be asked for at all (the admin's switches, 1.1.1.37)? */
	public function allowed(): bool {
		return $this->net->covers();
	}

	public function enabled(string $uid): bool {
		return $uid !== '' && $this->config->getUserValue($uid, 'fundus', self::KEY, '0') === '1';
	}

	public function setEnabled(string $uid, bool $on): bool {
		$this->config->setUserValue($uid, 'fundus', self::KEY, $on ? '1' : '0');
		if ($on) {
			try {
				// the job is in info.xml; added here too, in case the app was not upgraded (same version)
				\OCP\Server::get(\OCP\BackgroundJob\IJobList::class)->add(\OCA\Fundus\BackgroundJob\CoverJob::class);
			} catch (\Throwable $e) {
				// info.xml has it
			}
		}
		return $on;
	}

	/** The key under which an album's cover is kept (SearchService::albumKeyOf). */
	public static function keyOf(string $albumKey): string {
		return md5($albumKey);
	}

	/** Time of the album's online cover (for the picture's address), or null when it has none. */
	public function version(string $albumKey): ?int {
		$s = $this->state()[self::keyOf($albumKey)] ?? null;
		return is_array($s) && ($s[0] ?? '') === 'ok' ? (int)($s[1] ?? 0) : null;
	}

	/** The picture (JPEG or PNG bytes), or null. */
	public function picture(string $albumKey): ?string {
		if ($this->version($albumKey) === null) {
			return null;
		}
		try {
			$f = $this->folder()->get(self::keyOf($albumKey));
			return $f instanceof \OCP\Files\File ? (string)$f->getContent() : null;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** Removed by the user (a wrong picture): gone, and this album is not asked for again. */
	public function forget(string $albumKey): void {
		$k = self::keyOf($albumKey);
		try {
			$this->folder()->get($k)->delete();
		} catch (\Throwable $e) {
			// not there
		}
		$this->put($k, ['off', time()]);
	}

	/**
	 * The background work: albums of the users who switched it on that have no cover in any of
	 * their songs and were not asked for yet (or a miss long ago). Until the deadline.
	 * @return int albums asked for
	 */
	public function run(float $deadline): int {
		if (!$this->net->covers()) {
			return 0;   // switched off by the admin (1.1.1.37): nothing asked, nothing changed
		}
		$users = $this->config->getUsersForUserValue('fundus', self::KEY, '1');
		if ($users === []) {
			return 0;
		}
		$albums = $this->gather(array_map('strval', $users));
		$state = $this->state();
		// names for the albums asked for before 1.1.1.12 (the list "no match" shows them)
		$named = [];
		foreach ($albums as $ak => $a) {
			$k = self::keyOf((string)$ak);
			$s = $state[$k] ?? null;
			if (is_array($s) && !isset($s[3])) {
				$named[$k] = [(string)$s[0], (int)($s[1] ?? 0), $a['artist'], $a['album']];
			}
		}
		if ($named !== []) {
			$this->putMany($named);
			$state = $this->state();
		}
		$this->keepProgress($albums);
		$n = 0;
		foreach ($albums as $ak => $a) {   // commits: one per album asked for over the network
			if (microtime(true) > $deadline - 12) {
				break;
			}
			if ($a['has'] || $a['artist'] === '') {
				continue;
			}
			$s = $state[self::keyOf((string)$ak)] ?? null;
			if (!$this->due($s)) {
				continue;
			}
			$r = $this->ask((string)$ak, $a);
			if ($r === null) {
				break;   // the covers could not be kept (storage): next run
			}
			$n++;
			$this->keepProgress($albums);   // after every album (1.1.1.16): the bar moves with each one
		}
		$this->keepProgress($albums);
		return $n;
	}

	/**
	 * To be asked (again): never asked, after a failed try (1.1.1.14), or a miss long ago or of an
	 * older search (1.1.1.26). Such an album counts as open in the account menu and the progress bar.
	 */
	private function due(mixed $s): bool {
		return !is_array($s) || ($s[0] ?? '') === 'later'
			|| (($s[0] ?? '') === 'miss' && (($s[4] ?? '') !== $this->mark() || (int)($s[1] ?? 0) <= time() - self::RETRY_DAYS * 86400));
	}

	/**
	 * The mark of a miss: this search and the services asked (1.1.1.37) – a service the admin
	 * switches on later asks the misses again.
	 */
	private function mark(): string {
		$m = self::ALL;
		foreach (NetPolicy::SERVICES as $sv) {
			$m .= $this->net->cover($sv) ? ':' . $sv[0] : '';
		}
		return $m;
	}

	/**
	 * The albums of these users: name, the artist most of its songs name, whether a song has a
	 * cover in its file. @return array<string, array{album:string, artist:string, has:bool}>
	 */
	private function gather(array $uids): array {
		$albums = [];
		foreach ($uids as $uid) {
			foreach ($this->store->audioRows($uid) as $row) {
				$sl = AudioTags::slots((string)$row['content']);
				$ak = SearchService::albumKeyOf($sl, (string)$row['path']);
				if ($ak === null) {
					continue;
				}
				$a = &$albums[$ak];
				$a ??= ['album' => trim($sl[2]), 'artists' => [], 'has' => false, 'users' => [], 'aa' => false, 'n' => 0];
				$a['users'][$uid] = true;
				if ((string)$row['thumb'] === '@') {
					$a['has'] = true;
				}
				$artist = trim($sl[3]) !== '' ? trim($sl[3]) : trim($sl[1]);
				$a['aa'] = $a['aa'] || trim($sl[3]) !== '';
				$a['n']++;
				if ($artist !== '') {
					$a['artists'][$artist] = ($a['artists'][$artist] ?? 0) + 1;
				}
				unset($a);
			}
		}
		foreach ($albums as &$a) {
			arsort($a['artists']);
			$a['artist'] = $a['artists'] === [] ? '' : (string)array_key_first($a['artists']);
			// no album artist and the songs by many different artists: a compilation (1.1.1.26)
			if (!$a['aa'] && count($a['artists']) >= 3 && reset($a['artists']) * 2 < $a['n']) {
				$a['artist'] = 'Various Artists';
			}
			unset($a['artists'], $a['aa'], $a['n']);
		}
		unset($a);
		return $albums;
	}

	/**
	 * One album asked for and its answer kept: 'ok', 'miss', 'later' (the picture could not be
	 * fetched – nothing kept, the next run asks again), or null when MusicBrainz failed.
	 */
	private function ask(string $ak, array $a): ?string {
		$k = self::keyOf($ak);
		$r = $this->lookup($a['artist'], $a['album']);
		if ($r === null) {
			return null;
		}
		if ($r === self::LATER) {
			// no service answered: asked again in the next run – after 3 failed tries it counts as
			// "no match" (in the list, the progress bar ends; Jo 05.12.2026)
			$prev = $this->readState()[$k] ?? null;
			$tries = (is_array($prev) && ($prev[0] ?? '') === 'later' ? (int)($prev[4] ?? 0) : 0) + 1;
			$this->put($k, $tries >= 3 ? ['miss', time(), $a['artist'], $a['album'], $this->mark()] : ['later', time(), $a['artist'], $a['album'], $tries]);
			return 'later';
		}
		if ($r === '') {
			$this->put($k, ['miss', time(), $a['artist'], $a['album'], $this->mark(), $this->hint, $this->hint !== '' ? $this->hintPic : []]);
			return 'miss';
		}
		try {
			$dir = $this->folder();
			if ($dir->nodeExists($k)) {
				$dir->get($k)->putContent($r);
			} else {
				$dir->newFile($k, $r);
			}
			$this->put($k, ['ok', time(), $a['artist'], $a['album']]);
			$this->store->markChanged();   // the lists show it
			return 'ok';
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not keep a cover: ' . $e->getMessage(), ['app' => 'fundus']);
			return null;
		}
	}

	/**
	 * For the account menu (1.1.1.12): how many of this user's albums without a cover of their own
	 * have one from the internet, found none, were removed, wait to be asked – and those without a
	 * match, by name. @return array{ok:int, miss:int, off:int, open:int, misses:list<array{k:string, artist:string, album:string, t:int}>}
	 */
	public function stats(string $uid): array {
		$out = ['ok' => 0, 'miss' => 0, 'off' => 0, 'open' => 0, 'misses' => [], 'offs' => []];
		$state = $this->state();
		foreach ($this->gather([$uid]) as $ak => $a) {
			if ($a['has'] || $a['artist'] === '') {
				continue;
			}
			$k = self::keyOf((string)$ak);
			$s = $this->due($state[$k] ?? null) ? '' : ($state[$k][0] ?? '');   // a miss to be asked again is open (1.1.1.27)
			if ($s === 'ok') {
				$out['ok']++;
			} elseif ($s === 'off') {
				$out['off']++;   // removed in the player or excluded in this list – can be taken back (1.1.1.25)
				$out['offs'][] = ['k' => $k, 'artist' => $a['artist'], 'album' => $a['album'], 't' => (int)($state[$k][1] ?? 0)];
			} elseif ($s === 'miss') {
				$out['miss']++;
				$out['misses'][] = ['k' => $k, 'artist' => $a['artist'], 'album' => $a['album'], 't' => (int)($state[$k][1] ?? 0), 'hint' => (string)($state[$k][5] ?? ''), 'take' => (string)($state[$k][5] ?? '') !== ''];
			} else {
				$out['open']++;
			}
		}
		usort($out['misses'], fn ($x, $y) => strnatcasecmp($x['artist'], $y['artist']) ?: strnatcasecmp($x['album'], $y['album']));
		usort($out['offs'], fn ($x, $y) => strnatcasecmp($x['artist'], $y['artist']) ?: strnatcasecmp($x['album'], $y['album']));
		$total = $out['ok'] + $out['miss'] + $out['off'] + $out['open'];
		$this->config->setUserValue($uid, 'fundus', 'covers_progress', (string)json_encode(['done' => $total - $out['open'], 'total' => $total, 't' => time()]));
		return $out;
	}

	/** An excluded (or removed) album back into the search (account menu, 1.1.1.25): asked in the next run. */
	public function include(string $uid, string $k): bool {
		foreach ($this->gather([$uid]) as $ak => $a) {
			if (self::keyOf((string)$ak) === $k) {
				$s = $this->readState();
				unset($s[$k]);
				$this->state = $s;
				$this->writeState($s);
				return true;
			}
		}
		return false;
	}

	/**
	 * All of this user's albums without a match back into the search (account menu, 1.1.1.28): they
	 * count as open and the background job asks for them again. Found and excluded ones stay.
	 * @return int how many
	 */
	public function includeMisses(string $uid): int {
		$s = $this->readState();
		$n = 0;
		foreach ($this->gather([$uid]) as $ak => $a) {
			$k = self::keyOf((string)$ak);
			if (!$a['has'] && ($s[$k][0] ?? '') === 'miss' && !$this->due($s[$k])) {
				unset($s[$k]);
				$n++;
			}
		}
		if ($n > 0) {
			$this->state = $s;
			$this->writeState($s);
			$this->stats($uid);   // the progress bar shows them at once
		}
		return $n;
	}

	/** One album left out of the search for good (account menu, 1.1.1.14): like a removed cover. */
	public function exclude(string $uid, string $k): bool {
		foreach ($this->gather([$uid]) as $ak => $a) {   // commits: one per album asked for over the network
			if (self::keyOf((string)$ak) === $k) {
				try {
					$this->folder()->get($k)->delete();
				} catch (\Throwable $e) {
					// no picture
				}
				$this->put($k, ['off', time(), $a['artist'], $a['album']]);
				$this->store->markChanged();
				return true;
			}
		}
		return false;
	}

	/*
	 * The progress bar of the covers (1.1.1.14, app and Nextcloud page): per user how many of his
	 * albums without a cover of their own were asked for already, of all of them – an album that
	 * waits for another try after a failed one counts as not done. Kept in his settings by the
	 * background job (the status is asked for often; counting needs all songs).
	 */
	private function keepProgress(array $albums): void {
		$state = $this->readState();
		$per = [];
		foreach ($albums as $ak => $a) {
			if ($a['has'] || $a['artist'] === '') {
				continue;
			}
			$s = $state[self::keyOf((string)$ak)] ?? null;
			$asked = !$this->due($s);
			foreach (array_keys($a['users'] ?? []) as $uid) {
				$per[$uid] ??= [0, 0];
				$per[$uid][1]++;
				if ($asked) {
					$per[$uid][0]++;
				}
			}
		}
		foreach ($per as $uid => [$done, $total]) {   // commits: one per user, every few seconds
			$this->config->setUserValue((string)$uid, 'fundus', 'covers_progress', (string)json_encode(['done' => $done, 'total' => $total, 't' => time()]));
		}
	}

	/** For the status line (1.1.1.17): {done, total} of this user's albums without a cover of their own, or null when off. */
	public function counts(string $uid): ?array {
		if (!$this->enabled($uid)) {
			return null;
		}
		$p = json_decode($this->config->getUserValue($uid, 'fundus', 'covers_progress', ''), true);
		return is_array($p) ? ['done' => (int)($p['done'] ?? 0), 'total' => (int)($p['total'] ?? 0)] : ['done' => 0, 'total' => 0];
	}

	/** For the status: {done, total} while covers are still being looked up for this user, else null. */
	public function progress(string $uid): ?array {
		if (!$this->enabled($uid)) {
			return null;
		}
		$p = json_decode($this->config->getUserValue($uid, 'fundus', 'covers_progress', ''), true);
		if (!is_array($p) || (int)($p['total'] ?? 0) <= (int)($p['done'] ?? 0)) {
			return null;
		}
		return ['done' => (int)$p['done'], 'total' => (int)$p['total']];
	}

	/**
	 * One album without a match asked for again now (account menu): 'ok', 'miss', 'busy' (the service
	 * did not answer – later again) or 'gone' (no such album any more).
	 */
	public function retry(string $uid, string $k): string {
		if (!$this->net->covers()) {
			return 'blocked';   // the admin switched the cover services off (1.1.1.37)
		}
		foreach ($this->gather([$uid]) as $ak => $a) {   // commits: one per album asked for over the network
			if (self::keyOf((string)$ak) === $k && !$a['has'] && $a['artist'] !== '') {
				$r = $this->ask((string)$ak, $a);
				return $r === null || $r === 'later' ? 'busy' : $r;
			}
		}
		return 'gone';
	}

	/**
	 * The closest answer shown under an album without a match taken over by hand (1.1.1.55, Jo): its
	 * picture fetched and kept as the album's cover. An older miss knows only the words of its hint:
	 * then the album is asked again first (which may find a clear match as well). 'ok', 'miss' (no
	 * picture to take), 'busy' (a service did not answer), 'gone' or 'blocked'.
	 */
	public function take(string $uid, string $k): string {
		if (!$this->net->covers()) {
			return 'blocked';
		}
		foreach ($this->gather([$uid]) as $ak => $a) {   // commits: one per album asked for over the network
			if (self::keyOf((string)$ak) !== $k || $a['has'] || $a['artist'] === '') {
				continue;
			}
			$st = $this->readState()[$k] ?? null;
			$pic = is_array($st) && ($st[0] ?? '') === 'miss' && is_array($st[6] ?? null) ? $st[6] : [];
			if (count($pic) !== 2) {
				$r = $this->ask((string)$ak, $a);
				if ($r === 'ok') {
					return 'ok';
				}
				if ($r === null || $r === 'later') {
					return 'busy';
				}
				$pic = $this->hintPic;
			}
			if (count($pic) !== 2 || !$this->net->cover((string)$pic[0])) {
				return count($pic) === 2 ? 'blocked' : 'miss';
			}
			$b = $this->fetchImage((string)$pic[0], (string)$pic[1]);
			if ($b === null) {
				return 'busy';
			}
			if ($b === '') {
				return 'miss';
			}
			try {
				$dir = $this->folder();
				if ($dir->nodeExists($k)) {
					$dir->get($k)->putContent($b);
				} else {
					$dir->newFile($k, $b);
				}
				$this->put($k, ['ok', time(), $a['artist'], $a['album']]);
				$this->store->markChanged();
				return 'ok';
			} catch (\Throwable $e) {
				$this->logger->warning('Fundus: could not keep a cover: ' . $e->getMessage(), ['app' => 'fundus']);
				return 'busy';
			}
		}
		return 'gone';
	}

	/** The cover's bytes, '' when there is no clear match or no picture, null when the service failed. */
	/*
	 * Where covers are looked up (1.1.1.14, Jo: MusicBrainz and its archive were slow): Deezer first
	 * (fast, 1000 px), then Apple's iTunes search, last MusicBrainz for rarer albums. The first clear
	 * match wins. A service that does not answer does not count as "no match": then the album is
	 * asked again in a later run.
	 */
	private function lookup(string $artist, string $album): ?string {
		$this->hint = '';
		$this->hintN = 0;
		$this->hintPic = [];
		// names garbled by a change of code page ("Ã¼" for "ü") or written decomposed (Mac): repaired
		// for the search only, the tags stay as they are (1.1.1.34)
		$artist = self::repair($artist);
		$album = self::repair($album);
		// a compilation ("Various", "VA", "Diverse" …) is looked up by its title alone (1.1.1.26)
		$va = self::isVarious($artist);
		// the cleaned title first ("!K7 CD 1 v 2" → "!K7"), then the title as tagged
		$titles = array_values(array_unique(array_filter([self::cleanTitle($album), trim($album)], fn ($t) => $t !== '')));
		$failed = false;
		foreach ($titles as $title) {
			foreach ($this->services(['deezer' => 'deezer', 'itunes' => 'itunes', 'lookupMb' => 'musicbrainz']) as $fn) {
				$r = $this->$fn($artist, $title, $va);
				if ($r === null || $r === self::LATER) {
					$failed = true;
					continue;
				}
				if ($r !== '') {
					return $r;
				}
			}
		}
		// no exact match: a loose second search (1.1.1.34, Jo: albums bought at iTunes not found –
		// their tags differ a little from Apple's names). Artist and album as one free search; taken
		// is a result by this artist whose title and artist hold the album's words – only a clear one.
		foreach ($this->services(['itunesLoose' => 'itunes', 'deezerLoose' => 'deezer']) as $fn) {
			$r = $this->$fn($artist, $titles[0] ?? $album, $va);
			if ($r === null || $r === self::LATER) {
				$failed = true;
				continue;
			}
			if ($r !== '') {
				$this->hint = '';
				return $r;
			}
		}
		return $failed ? self::LATER : '';
	}

	/** The lookups the admin allows (1.1.1.37). @param array<string,string> $fns method => service */
	private function services(array $fns): array {
		return array_keys(array_filter($fns, fn ($s) => $this->net->cover($s)));
	}

	/** Mojibake of a code page change repaired, decomposed letters composed (search only). */
	public static function repair(string $s): string {
		if (preg_match('/[\x{00C2}\x{00C3}][\x{0080}-\x{00BF}\x{2018}-\x{201E}\x{2020}-\x{2122}\x{0152}\x{0153}\x{0160}\x{0161}\x{0178}\x{017D}\x{017E}\x{0192}\x{02C6}\x{02DC}]|\x{00E2}\x{20AC}/u', $s)) {
			$t = @mb_convert_encoding($s, 'Windows-1252', 'UTF-8');
			if (is_string($t) && $t !== '' && mb_check_encoding($t, 'UTF-8')) {
				$s = $t;
			}
		}
		if (class_exists(\Normalizer::class)) {
			$n = \Normalizer::normalize($s, \Normalizer::FORM_C);
			if (is_string($n)) {
				$s = $n;
			}
		}
		return $s;
	}

	/** The words of a name that tell it apart: no short ones, no plain numbers, no fillers. */
	private static function sigWords(string $s): array {
		$t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', self::repair($s));
		$s = strtolower(is_string($t) && $t !== '' ? $t : $s);
		$s = str_replace('&', ' and ', $s);
		$out = [];
		foreach (preg_split('/[^a-z0-9]+/', $s, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $w) {
			if (strlen($w) >= 3 && !ctype_digit($w) && !in_array($w, ['and', 'the', 'und', 'der', 'die', 'das', 'feat', 'with'], true)) {
				$out[$w] = true;
			}
		}
		return array_keys($out);
	}

	/**
	 * The loose choice among a service's answers (1.1.1.34): by this artist (also as part of a
	 * credit like "Stanley Clarke & George Duke"; a compilation by any), all of the album's words in
	 * the result's title or artist (one may lack from four on). Of those the one with the fewest
	 * other words – two equally close of different names: none. Keeps the closest answer as a hint.
	 */
	private function pickLoose(string $service, array $list, string $album, string $artist, bool $va, callable $title, callable $by, ?callable $pic = null): ?array {
		$want = self::sigWords(self::cleanTitle($album));
		if ($want === []) {
			return null;
		}
		$wantArtist = self::norm($artist);
		$best = null;
		$tie = false;
		foreach ($list as $x) {
			if (!is_array($x)) {
				continue;
			}
			$t = $title($x);
			$b = $by($x);
			$have = array_flip(self::sigWords($t . ' ' . $b));
			$hit = count(array_filter($want, fn ($w) => isset($have[$w])));
			if ($hit > $this->hintN) {
				$this->hintN = $hit;
				$this->hint = $service . ': ' . $b . ' · ' . $t;
				$u = $pic !== null ? (string)$pic($x) : '';
				$this->hintPic = $u !== '' ? [strtolower($service) === 'apple' ? 'itunes' : 'deezer', $u] : [];
			}
			if ($hit < count($want) - (count($want) >= 4 ? 1 : 0)) {
				continue;
			}
			$nb = self::norm($b);
			if (!$va && !(self::sameArtist($nb, $wantArtist) || ($wantArtist !== '' && str_contains($nb, $wantArtist)))) {
				continue;
			}
			$extra = count(self::sigWords(self::cleanTitle($t))) - $hit;
			if ($best === null || $extra < $best[1]) {
				$best = [$x, $extra, self::norm(self::cleanTitle($t))];
				$tie = false;
			} elseif ($extra === $best[1] && self::norm(self::cleanTitle($t)) !== $best[2]) {
				$tie = true;
			}
		}
		return $best !== null && !$tie ? $best[0] : null;
	}

	/** Apple's search, loose: artist and album as one free term. */
	private function itunesLoose(string $artist, string $album, bool $va): ?string {
		$j = $this->json('itunes', 3.2, 'https://itunes.apple.com/search?' . http_build_query([
			'term' => trim(($va ? '' : $artist . ' ') . self::cleanTitle($album)), 'entity' => 'album', 'media' => 'music', 'limit' => 50, 'country' => 'DE']));
		if ($j === null) {
			return null;
		}
		$a = $this->pickLoose('Apple', (array)($j['results'] ?? []), $album, $artist, $va, fn ($x) => (string)($x['collectionName'] ?? ''), fn ($x) => (string)($x['artistName'] ?? ''),
			fn ($x) => self::bigApple((string)($x['artworkUrl100'] ?? '')));
		$url = $a !== null ? (string)($a['artworkUrl100'] ?? '') : '';
		if ($url !== '') {
			return $this->fetchImage('itunes', self::bigApple($url));
		}
		return '';
	}

	/** Apple's picture address at 1000 px. */
	private static function bigApple(string $url): string {
		return $url === '' ? '' : (preg_replace('#/\d+x\d+(bb)?\.(jpg|png)$#', '/1000x1000bb.jpg', $url) ?? $url);
	}

	/** Deezer's search, loose: artist and album as one free query. */
	private function deezerLoose(string $artist, string $album, bool $va): ?string {
		$j = $this->json('deezer', 0.15, 'https://api.deezer.com/search/album?' . http_build_query([
			'q' => trim(($va ? '' : $artist . ' ') . self::cleanTitle($album)), 'limit' => 25]));
		if ($j === null || isset($j['error'])) {
			return null;
		}
		$a = $this->pickLoose('Deezer', (array)($j['data'] ?? []), $album, $artist, $va, fn ($x) => (string)($x['title'] ?? ''), fn ($x) => (string)($x['artist']['name'] ?? ''),
			function ($x) {
				$u = (string)($x['cover_xl'] ?? ($x['cover_big'] ?? ''));
				return str_contains($u, '/images/cover//') ? '' : $u;
			});
		if ($a !== null) {
			$url = (string)($a['cover_xl'] ?? ($a['cover_big'] ?? ''));
			if ($url !== '' && !str_contains($url, '/images/cover//')) {
				return $this->fetchImage('deezer', $url);
			}
		}
		return '';
	}

	/** "Various", "VA", "V.A.", "Various Artists", "Diverse", "Verschiedene", "Sampler" … (any case). */
	public static function isVarious(string $artist): bool {
		return in_array(self::norm($artist), self::VA_NAMES, true);
	}

	/**
	 * The album's title without what is no part of it: "CD 1", "Disc 2", "1 v 2", "(1/2)",
	 * "[Deluxe Edition]", "(Remastered 2011)" … – "Vol. 3" stays (it names the album).
	 */
	public static function cleanTitle(string $t): string {
		$words = 'remaster|deluxe|edition|expanded|anniversary|bonus|special|limited|disc|disk|cd\\s*\\d|explicit|version';
		for ($i = 0; $i < 4; $i++) {
			$was = $t;
			// brackets with such words
			$t = preg_replace('/\\s*[\\(\\[][^\\)\\]]*(' . $words . ')[^\\)\\]]*[\\)\\]]\\s*/iu', ' ', $t) ?? $t;
			// "CD 1", "Disc 2 of 3", "CD1 v 2" at the end
			$t = preg_replace('/[\\s,:\\-–]*\\b(cd|disc|disk)\\s*\\d+(\\s*(v|von|of|\\/)\\s*\\d+)?\\s*$/iu', '', $t) ?? $t;
			// "1 v 2", "1 von 2", "(1/2)", "1/2" at the end
			$t = preg_replace('/[\\s,:\\-–]*[\\(\\[]?\\s*\\d+\\s*(v|von|of|\\/)\\s*\\d+\\s*[\\)\\]]?\\s*$/iu', '', $t) ?? $t;
			$t = preg_replace('/^[\\s,:\\-–]+|[\\s,:\\-–]+$/u', '', preg_replace('/\\s+/u', ' ', $t) ?? $t) ?? $t;
			if ($t === $was) {
				break;
			}
		}
		return $t;
	}

	/** Deezer's album search: the bytes of the cover, '' for no clear match, null when it failed. */
	private function deezer(string $artist, string $album, bool $va = false): ?string {
		$q = ($va ? '' : 'artist:"' . str_replace('"', '', $artist) . '" ') . 'album:"' . str_replace('"', '', $album) . '"';
		$j = $this->json('deezer', 0.15, 'https://api.deezer.com/search/album?' . http_build_query(['q' => $q, 'limit' => 25]));
		if ($j === null || isset($j['error'])) {
			return null;
		}
		$a = self::pick((array)($j['data'] ?? []), $album, $artist, $va, fn ($x) => (string)($x['title'] ?? ''), fn ($x) => (string)($x['artist']['name'] ?? ''));
		if ($a !== null) {
			$url = (string)($a['cover_xl'] ?? ($a['cover_big'] ?? ''));
			if ($url !== '' && !str_contains($url, '/images/cover//')) {   // Deezer's empty cover
				return $this->fetchImage('deezer', $url);
			}
		}
		return '';
	}

	/**
	 * The clear match among a service's answers: same title and same artist – for a compilation
	 * (1.1.1.26) one credited to "Various Artists" (or the like), else the only one of that title.
	 */
	private static function pick(array $list, string $album, string $artist, bool $va, callable $title, callable $by): ?array {
		$same = array_values(array_filter($list, fn ($x) => is_array($x) && self::sameAlbum($title($x), $album)));
		if (!$va) {
			foreach ($same as $x) {
				if (self::sameArtist(self::norm($by($x)), self::norm($artist))) {
					return $x;
				}
			}
			return null;
		}
		foreach ($same as $x) {
			if (self::isVarious($by($x))) {
				return $x;
			}
		}
		return count($same) === 1 ? $same[0] : null;
	}

	/** Apple's iTunes search: the bytes of the cover (enlarged to 1000 px), '', or null when it failed. */
	private function itunes(string $artist, string $album, bool $va = false): ?string {
		// by the album's name, the artist checked below (1.1.1.25: artist and album as one term found too
		// little – many albums bought at iTunes came back without a match)
		$j = $this->json('itunes', 3.2, 'https://itunes.apple.com/search?' . http_build_query([
			'term' => $album, 'attribute' => 'albumTerm', 'entity' => 'album', 'media' => 'music', 'limit' => 50, 'country' => 'DE']));
		if ($j === null) {
			return null;
		}
		$a = self::pick((array)($j['results'] ?? []), $album, $artist, $va, fn ($x) => (string)($x['collectionName'] ?? ''), fn ($x) => (string)($x['artistName'] ?? ''));
		$url = $a !== null ? (string)($a['artworkUrl100'] ?? '') : '';
		if ($url !== '') {
			return $this->fetchImage('itunes', preg_replace('#/\d+x\d+(bb)?\.(jpg|png)$#', '/1000x1000bb.jpg', $url) ?? $url);
		}
		return '';
	}

	/** A JSON answer of a service (its own pace, shared across processes), null when it failed. */
	private function json(string $service, float $every, string $url): ?array {
		for ($try = 0; $try < 2; $try++) {
			$this->gate($service, $every);
			try {
				$resp = $this->http->newClient()->get($url, [
					'timeout' => 12,
					'connect_timeout' => 6,
					'headers' => ['User-Agent' => $this->agent(), 'Accept' => 'application/json'],
				]);
				$j = json_decode((string)$resp->getBody(), true);
				return is_array($j) ? $j : null;
			} catch (\Throwable $e) {
				$code = (int)$e->getCode();
				if (in_array($code, [429, 503, 403], true) && $try === 0) {
					usleep(2500000);
					continue;
				}
				$this->logger->info('Fundus: ' . $service . ' did not answer (' . $code . '): ' . $e->getMessage(), ['app' => 'fundus']);
				return null;
			}
		}
		return null;
	}

	/** A cover picture from a service's image server: bytes, '' when it is no picture, null when it failed. */
	private function fetchImage(string $service, string $url): ?string {
		try {
			$b = (string)$this->http->newClient()->get($url, [
				'timeout' => 20,
				'connect_timeout' => 6,
				'headers' => ['User-Agent' => $this->agent()],
			])->getBody();
			$info = @getimagesizefromstring($b);
			return is_array($info) && in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true) ? $b : '';
		} catch (\Throwable $e) {
			if ((int)$e->getCode() === 404) {
				return '';
			}
			$this->logger->info('Fundus: ' . $service . ' picture did not load: ' . $e->getMessage(), ['app' => 'fundus']);
			return null;
		}
	}

	/** The same album – also when one of the two says "(Remastered)", "[Deluxe Edition]" or "CD 1 v 2". */
	private static function sameAlbum(string $a, string $b): bool {
		$c = fn ($s) => self::norm(self::cleanTitle($s)) ?: self::norm($s);
		$x = $c($a);
		return $x !== '' && $x === $c($b);
	}

	private function lookupMb(string $artist, string $album, bool $va = false): ?string {
		// a compilation by MusicBrainz' own "Various Artists" (1.1.1.26)
		$q = 'release:"' . self::lucene($album) . '" AND ' . ($va ? 'arid:' . self::MB_VA : 'artist:"' . self::lucene($artist) . '"');
		$j = $this->mb(self::MB . '?' . http_build_query(['query' => $q, 'fmt' => 'json', 'limit' => 15]));
		if ($j === null) {
			return null;
		}
		$wantArtist = self::norm($artist);
		$groups = [];
		$releases = [];
		foreach ((array)($j['releases'] ?? []) as $rel) {
			if (!is_array($rel) || (int)($rel['score'] ?? 0) < 80 || !self::sameAlbum((string)($rel['title'] ?? ''), $album)) {
				continue;
			}
			$credit = '';
			foreach ((array)($rel['artist-credit'] ?? []) as $c) {
				$credit .= (string)($c['name'] ?? ($c['artist']['name'] ?? '')) . (string)($c['joinphrase'] ?? '');
			}
			if (!$va && !self::sameArtist(self::norm($credit), $wantArtist)) {
				continue;
			}
			$rg = (string)($rel['release-group']['id'] ?? '');
			if ($rg !== '' && !in_array($rg, $groups, true)) {
				$groups[] = $rg;
			}
			$releases[] = (string)($rel['id'] ?? '');
		}
		// the album's main cover first (its release group), then single releases
		$tries = array_merge(
			array_map(fn ($id) => 'release-group/' . $id, array_slice($groups, 0, 2)),
			array_map(fn ($id) => 'release/' . $id, array_slice(array_filter($releases), 0, 3)),
		);
		$failed = false;
		foreach ($tries as $t) {
			$img = $this->caa($t . '/front-500');
			if ($img === null) {
				$failed = true;   // the archive was slow or away: the next one may still answer
				continue;
			}
			if ($img !== '') {
				return $img;
			}
		}
		// a match, but its picture could not be fetched: later again, not "no match" (1.1.1.13)
		return $failed ? self::LATER : '';
	}

	/**
	 * A MusicBrainz answer, null when it failed. One request per second at most – across processes:
	 * the background job and "Search again" in the account menu share one gate (a lock file), else
	 * MusicBrainz refused the second with 503 (1.1.1.13, Jo: "no connection"). A 503 is tried again
	 * twice after a pause.
	 */
	private function mb(string $url): ?array {
		for ($try = 0; $try < 3; $try++) {
			$this->gate();
			try {
				$resp = $this->http->newClient()->get($url, [
					'timeout' => 15,
					'connect_timeout' => 6,
					'headers' => ['User-Agent' => $this->agent(), 'Accept' => 'application/json'],
				]);
				$j = json_decode((string)$resp->getBody(), true);
				return is_array($j) ? $j : null;
			} catch (\Throwable $e) {
				$code = (int)$e->getCode();
				if (($code === 503 || $code === 429 || str_contains($e->getMessage(), ' 503 ')) && $try < 2) {
					usleep(2000000);
					continue;
				}
				$this->logger->info('Fundus: MusicBrainz did not answer (' . $code . '): ' . $e->getMessage(), ['app' => 'fundus']);
				return null;
			}
		}
		return null;
	}

	/** Waits until a second has passed since the last request to MusicBrainz from this server. */
	private function gate(string $service = 'musicbrainz', float $every = 1.1): void {
		$f = @fopen(sys_get_temp_dir() . '/fundus_' . $service . '.gate', 'c+');
		if ($f === false) {
			$wait = ($this->lastAt[$service] ?? 0.0) + $every - microtime(true);
			if ($wait > 0) {
				usleep((int)($wait * 1e6));
			}
			$this->lastAt[$service] = microtime(true);
			return;
		}
		try {
			flock($f, LOCK_EX);
			$last = (float)stream_get_contents($f);
			$wait = $last + $every - microtime(true);
			if ($wait > 0) {
				usleep((int)(min($wait, $every + 1.0) * 1e6));
			}
			$now = microtime(true);
			ftruncate($f, 0);
			rewind($f);
			fwrite($f, (string)$now);
			fflush($f);
			$this->lastAt[$service] = $now;
		} finally {
			flock($f, LOCK_UN);
			fclose($f);
		}
	}

	/** A picture from the Cover Art Archive: its bytes, '' when there is none, null when it failed. */
	private function caa(string $path): ?string {
		try {
			$resp = $this->http->newClient()->get(self::CAA . $path, [
				'timeout' => 20,
				'connect_timeout' => 6,
				'headers' => ['User-Agent' => $this->agent()],
			]);
			$b = (string)$resp->getBody();
			$info = @getimagesizefromstring($b);
			return is_array($info) && in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true) ? $b : '';
		} catch (\Throwable $e) {
			$code = method_exists($e, 'getCode') ? (int)$e->getCode() : 0;
			if ($code === 404 || str_contains($e->getMessage(), '404')) {
				return '';   // no picture for this one
			}
			$this->logger->info('Fundus: Cover Art Archive did not answer: ' . $e->getMessage(), ['app' => 'fundus']);
			return null;
		}
	}

	private function agent(): string {
		$xml = @simplexml_load_file(__DIR__ . '/../../appinfo/info.xml');
		$v = $xml !== false ? (string)$xml->version : '';
		return 'Fundus/' . $v . ' ( https://jofabry.de/index.html?project=projekt-fundus; info@jofabry.de )';
	}

	/** Compared without case, accents, signs and a leading "The". */
	private static function norm(string $s): string {
		$s = self::repair($s);
		$t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
		$s = strtolower(is_string($t) && $t !== '' ? $t : $s);
		$s = preg_replace('/^the\s+/', '', trim($s)) ?? $s;
		$s = str_replace('&', 'and', $s);
		return preg_replace('/[^a-z0-9]+/', '', $s) ?? $s;
	}

	/** "Miles Davis" and "Miles Davis Quintet", "Simon & Garfunkel" and "Simon and Garfunkel". */
	private static function sameArtist(string $credit, string $want): bool {
		return $credit !== '' && $want !== '' && ($credit === $want || str_starts_with($credit, $want) || str_starts_with($want, $credit));
	}

	private static function lucene(string $s): string {
		return str_replace(['\\', '"'], ['\\\\', '\\"'], $s);
	}

	// ------------------------------------------------------------------ keeping

	private function folder(): Folder {
		$iid = (string)$this->config->getSystemValue('instanceid', '');
		$base = '/appdata_' . $iid . '/fundus';
		try {
			$app = $this->root->get($base);
		} catch (NotFoundException $e) {
			$app = $this->root->newFolder($base);
		}
		if (!$app instanceof Folder) {
			throw new \RuntimeException('no app data folder');
		}
		try {
			$f = $app->get('covers');
		} catch (NotFoundException $e) {
			$f = $app->newFolder('covers');
		}
		if (!$f instanceof Folder) {
			throw new \RuntimeException('no covers folder');
		}
		return $f;
	}

	private function state(): array {
		if ($this->state === null) {
			$this->state = $this->readState();
		}
		return $this->state;
	}

	private function readState(): array {
		try {
			$f = $this->folder()->get('state.json');
			$j = json_decode((string)$f->getContent(), true);
			return is_array($j) ? $j : [];
		} catch (\Throwable $e) {
			return [];
		}
	}

	/** One album's state: read again before writing (the job and a removal in the player). */
	private function put(string $k, array $v): void {
		$this->putMany([$k => $v]);
	}

	private function putMany(array $vals): void {
		$s = $this->readState();
		foreach ($vals as $k => $v) {
			$s[$k] = $v;
		}
		$this->state = $s;
		$this->writeState($s);
	}

	private function writeState(array $s): void {
		try {
			$dir = $this->folder();
			$json = (string)json_encode($s);
			if ($dir->nodeExists('state.json')) {
				$dir->get('state.json')->putContent($json);
			} else {
				$dir->newFile('state.json', $json);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not keep the cover list: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}
}
