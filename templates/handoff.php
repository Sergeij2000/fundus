<?php
/**
 * Receiving page of the bookmarklet: hands the page data to js/handoff.js and moves on to Fundus.
 *
 * @var array $_
 */
?>
<!doctype html>
<html lang="<?php p($_['lang'] ?? 'de'); ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Fundus</title>
<style>
html, body { margin: 0; height: 100%; background: #242424; color: #b5b5af; font: 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
body { display: flex; align-items: center; justify-content: center; }
</style>
<script defer src="<?php p($_['script']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
</head>
<body data-target="<?php p($_['target']); ?>">
<p id="fundus-wait"><?php p($_['text']); ?></p>
<script type="application/json" id="fundus-handoff"><?php print_unescaped($_['data']); ?></script>
</body>
</html>
