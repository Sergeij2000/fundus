<?php
/** @var array $_ */
/**
 * The Fundus page in Nextcloud (1.3.3.18): the app in a frame, nothing else – see PageController::index().
 * allow: what the app uses in its own window too – the clipboard, sharing, full screen, music that goes on by itself.
 */
?>
<iframe id="fundus-frame" aria-label="Fundus" src="<?php p($_['embed']); ?>" data-login="<?php p($_['login']); ?>"
	allow="clipboard-read; clipboard-write; fullscreen; autoplay; picture-in-picture; screen-wake-lock"></iframe>
