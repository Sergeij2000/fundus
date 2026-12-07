<?php
/*
 * Fundus – the iPhone/iPad shortcut "Fundus+", unsigned, to stdout (used by update_fundus.sh,
 * which signs it with "shortcuts sign").
 *   php tools/make_shortcut.php > "Fundus+.shortcut"
 * One shortcut for every server: it asks for the Nextcloud address when it is added.
 */
declare(strict_types=1);
require __DIR__ . '/../lib/Service/Shortcut.php';
// One shortcut for every server: the Nextcloud address is asked when it is added on the iPhone
// (an address given here is no longer needed and is ignored).
// the Fundus version (appinfo/info.xml) shows in the shortcut, as the extension shows its version
$ver = preg_match('#<version>([^<]+)</version>#', (string)@file_get_contents(__DIR__ . '/../appinfo/info.xml'), $m) ? $m[1] : '';
// a shortcut cannot switch its language: both, English first
$comment = 'Fundus+' . ($ver !== '' ? ' – Version ' . $ver : '') . "\n"
	. 'Collects the page from the share menu of Safari, as you see it, into the Nextcloud whose address was given when adding it (copy it in "Manage Fundus+" in Fundus).' . "\n"
	. 'Erfasst die Seite aus dem Teilen-Menü von Safari so, wie du sie siehst, in die Nextcloud, deren Adresse beim Hinzufügen angegeben wurde (zum Kopieren in „Fundus+ verwalten“ in Fundus).';
echo \OCA\Fundus\Service\Shortcut::plist(\OCA\Fundus\Service\Shortcut::shortcutSource(__DIR__ . '/../js/bookmarklet.js'), $comment);
