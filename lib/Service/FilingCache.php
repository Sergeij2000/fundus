<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\ICacheFactory;

/**
 * WHERE THE WORKED-OUT FILING IS KEPT – THE ONE DOOR (1.3.6.42). Everything BinderService keeps between two requests, and the marks IndexStore leaves for it.
 *
 * Kept where the web server AND the background jobs see it, if there is such a place (Redis): only then can the background have the filing ready before
 * anybody opens the app. Else in the web server's own memory (APCu), as before – a background run has another one, so there it must not work anything out
 * (shared() says so). Memcached does not count: it takes no value above 1 MB.
 * Behind either the same once more on the disk, so that an update or a restart costs nothing: FilingKept (1.3.6.72).
 */
class FilingCache {
	private const NAME = 'fundus-filing';

	/** @return FilingKept @throws \Throwable without a cache: nothing is kept, callers work it out */
	public static function open() {
		$f = \OCP\Server::get(ICacheFactory::class);
		self::$dir ??= FilingKept::dir();
		return new FilingKept(self::shared() ? $f->createDistributed(self::NAME) : $f->createLocal(self::NAME), self::$dir);
	}

	/** Where it lies on the disk; asked once per request. */
	public static ?string $dir = null;

	/** What the filing is worked out by. Another text of one of these, and what is kept counts as the last result: shown at once, counted anew behind it. */
	private const BY = ['Alike', 'DirTree', 'DocTypes', 'DocWords', 'Firms', 'MailText', 'Names', 'Papers', 'PaperLines', 'PaperRoles', 'PrivateBinder', 'Slots', 'TextSound', 'Tokenizer'];

	/**
	 * The mark of the program the filing was worked out by. Until 1.3.6.71 every update emptied the memory, so new rules took hold by themselves; now they do
	 * because of this – and an update that changes nothing about the filing has nothing counted anew. Worked out from the files themselves: nobody has to remember it.
	 */
	public static function by(): string {
		static $by = null;
		if ($by === null) {
			$all = glob(__DIR__ . '/Binder*.php') ?: [];
			foreach (self::BY as $n) {
				$all[] = __DIR__ . '/' . $n . '.php';
			}
			sort($all);
			$by = substr(md5(implode('', array_map(fn ($f) => (string)@md5_file($f), $all))), 0, 12);
		}
		return $by;
	}

	/** Do background jobs and web requests see the same? */
	public static function shared(): bool {
		try {
			$c = \OCP\Server::get(\OCP\IConfig::class);
			$local = (string)$c->getSystemValue('memcache.local', '');
			return stripos((string)$c->getSystemValue('memcache.distributed', $local) ?: $local, 'redis') !== false;
		} catch (\Throwable $e) {
			return false;
		}
	}
}
