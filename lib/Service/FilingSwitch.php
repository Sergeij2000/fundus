<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IDBConnection;

/**
 * Filing (experimental), on or off – THE ONE DOOR (1.3.6.86, Jo: the filing is still being worked on and must not hold up everything else).
 *
 * The rules:
 *  1. Off for everybody new. Each account switches it on for itself: personal settings of Fundus, section "Filing (experimental)".
 *  2. Who had binders before the switch came keeps the filing. That is looked up once and written down, so that resetting it later does not switch it off.
 *  3. Off takes nothing away: binders, rules and what was filed by hand stay stored and are there again when it is switched on.
 *  4. Off means nowhere: no binders above the list, no places on the cards, no "File away", nothing counted in the background. On the server the entrances
 *     of BinderService ask here, and ApiController::filingCall() for everything that reads or changes a filing; in the browser FundusFiling.on()
 *     (src/js/ask/00-ask.js). Nobody else looks at the stored value.
 *  5. The binder "Private" is not meant: an unlocked private folder is seen nowhere else (PrivateBinder, rule 3). It comes on unlocking as ever.
 *  6. Kinds of document, senders and recipients are recognised all the same: search and filter live on them.
 * Tests: tests/ui/nc_filing_switch.js, tests/server/one_door.php (rule 4)
 */
class FilingSwitch {
	private const KEY = 'filing_on';

	/** @var array<string,bool> for this request */
	private static array $mem = [];

	public static function on(string $uid): bool {
		if (isset(self::$mem[$uid])) {
			return self::$mem[$uid];
		}
		try {
			$c = \OCP\Server::get(IConfig::class);
			$v = (string)$c->getUserValue($uid, 'fundus', self::KEY, '');
			if ($v === '') {   // rule 2; not written down while there are none: somebody else's update may still bring them
				if (!self::hasBinders($uid)) {
					return self::$mem[$uid] = false;
				}
				$c->setUserValue($uid, 'fundus', self::KEY, $v = '1');
			}
			return self::$mem[$uid] = $v === '1';
		} catch (\Throwable $e) {
			return true;   // without Nextcloud's settings (tests), or the database away for a moment: nothing disappears
		}
	}

	public static function set(string $uid, bool $on): void {
		\OCP\Server::get(IConfig::class)->setUserValue($uid, 'fundus', self::KEY, $on ? '1' : '0');
		self::$mem[$uid] = $on;
	}

	private static function hasBinders(string $uid): bool {
		$qb = \OCP\Server::get(IDBConnection::class)->getQueryBuilder();
		$qb->select('id')->from('fundus_binder')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->setMaxResults(1);
		$r = $qb->executeQuery();
		$has = $r->fetchOne() !== false;
		$r->closeCursor();
		return $has;
	}
}
