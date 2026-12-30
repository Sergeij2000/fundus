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
 */
class FilingCache {
	private const NAME = 'fundus-filing';

	/** @return \OCP\ICache @throws \Throwable without a cache: nothing is kept, callers work it out */
	public static function open() {
		$f = \OCP\Server::get(ICacheFactory::class);
		return self::shared() ? $f->createDistributed(self::NAME) : $f->createLocal(self::NAME);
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
