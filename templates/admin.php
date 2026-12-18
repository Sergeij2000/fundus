<?php
/** @var array $_ */
/** @var \OCP\IL10N $l */
\OCP\Util::addScript('fundus', 'admin');
\OCP\Util::addStyle('fundus', 'admin');
\OCP\Util::addTranslations('fundus');
$n = $_['net'];
$box = function (string $id, string $name, bool $on, string $label, string $hint = '') {
	echo '<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="' . $id . '" data-name="' . $name . '"'
		. ($on ? ' checked' : '') . '><label for="' . $id . '">' . htmlspecialchars($label) . '</label>'
		. ($hint !== '' ? '<br><em class="fundus-admin-hint">' . htmlspecialchars($hint) . '</em>' : '') . '</p>';
};
?>
<div id="fundus-admin" class="section">
	<h2>Fundus</h2>
	<?php $in = $_['installed'] ?? []; if (($in['version'] ?? '') !== '') { ?>
	<p class="settings-hint" id="fundus-installed"><?php p($in['at'] !== '' ? $l->t('Installed: version %1$s on %2$s', [$in['version'], $in['at']]) : $l->t('Installed: version %s', [$in['version']])); ?></p>
	<?php } ?>
	<?php if (!empty($_['all'])) { ?>
	<div id="fundus-all" data-all="<?php p((string)json_encode($_['all'])); ?>">
		<h3><?php p($l->t('All users')); ?></h3>
		<p id="fundus-all-space" class="fundus-space" role="alert" hidden></p>
		<div class="fundus-all-row" data-k="files"><span><?php p($l->t('Recording files')); ?></span><span class="fundus-all-bar"><span></span></span><span class="fundus-all-num"></span></div>
		<div class="fundus-all-row" data-k="content"><span><?php p($l->t('Indexing contents')); ?></span><span class="fundus-all-bar"><span></span></span><span class="fundus-all-num"></span></div>
		<div class="fundus-all-row" data-k="ocr" hidden><span><?php p($l->t('Text recognition')); ?></span><span class="fundus-all-bar"><span></span></span><span class="fundus-all-num"></span></div>
		<em class="fundus-admin-hint fundus-admin-hint-block fundus-admin-hint-flat" id="fundus-all-users"></em>
	</div>
	<?php } ?>
	<p class="settings-hint"><?php p($l->t('Fundus works without the internet. Here you decide what it may ask online services – each user then switches it on for themselves in the Fundus app (account menu).')); ?></p>
	<?php $box('fundus-net', 'net', $n['net'], $l->t('Allow internet services'), $l->t('Off: Fundus connects to no service on the internet.')); ?>
	<div class="fundus-admin-sub">
		<h3><?php p($l->t('Place names for photos')); ?></h3>
		<?php $box('fundus-geo', 'geocode', $n['geocode'], $l->t('Look up place names (OpenStreetMap Nominatim)'), $l->t('Only the coordinates are sent. The public server allows at most one request per second for all users – for many users, enter your own server.')); ?>
		<p class="fundus-admin-row">
			<label for="fundus-geourl"><?php p($l->t('Server address')); ?></label><br>
			<input type="url" id="fundus-geourl" data-name="geocoderUrl" value="<?php p($n['geocoderUrl']); ?>" placeholder="<?php p($_['geocoderDefault']); ?>" spellcheck="false">
		</p>
		<h3><?php p($l->t('Album covers')); ?></h3>
		<?php $box('fundus-mb', 'covers.musicbrainz', $n['covers']['musicbrainz'], 'MusicBrainz / Cover Art Archive', $l->t('Album name and artist are sent.')); ?>
		<?php $box('fundus-dz', 'covers.deezer', $n['covers']['deezer'], 'Deezer', $l->t('Album name and artist are sent. Deezer\'s terms do not allow keeping its pictures – switch on at your own responsibility.')); ?>
		<?php $box('fundus-it', 'covers.itunes', $n['covers']['itunes'], 'Apple (iTunes)', $l->t('Album name and artist are sent. Apple\'s search is meant for its store – switch on at your own responsibility.')); ?>
	</div>
	<h3><?php p($l->t('E-mail accounts')); ?></h3>
	<?php $box('fundus-mail', 'mail', !empty($n['mail']), $l->t('Allow e-mail accounts (IMAP)'), $l->t('Users can connect their mailboxes in the personal settings. Fundus then connects to their mail servers and keeps an index of the mails (sender, recipients, subject, text – no attachments) in the database; the mail itself is fetched when it is opened. Passwords are stored encrypted.')); ?>
	<?php $o = $_['ocr'] ?? null; if (is_array($o)) {
		// text recognition (1.1.1.71): only where a server-side OCR service was set up
		$names = ['deu' => $l->t('German'), 'eng' => $l->t('English'), 'fra' => $l->t('French'), 'spa' => $l->t('Spanish'),
			'ita' => $l->t('Italian'), 'nld' => $l->t('Dutch'), 'por' => $l->t('Portuguese'), 'pol' => $l->t('Polish'),
			'dan' => $l->t('Danish'), 'swe' => $l->t('Swedish'), 'nor' => $l->t('Norwegian'), 'fin' => $l->t('Finnish'),
			'ces' => $l->t('Czech'), 'hun' => $l->t('Hungarian'), 'tur' => $l->t('Turkish'), 'rus' => $l->t('Russian'),
			'ell' => $l->t('Greek'), 'deu_frak' => $l->t('German (Fraktur)'), 'lat' => $l->t('Latin')];
		$codes = array_values(array_unique(array_merge($o['available'], $o['langs'])));
		usort($codes, function ($a, $b) use ($names) {
			$pa = array_search($a, ['deu', 'eng'], true);
			$pb = array_search($b, ['deu', 'eng'], true);
			if ($pa !== false || $pb !== false) {
				return ($pa === false ? 9 : $pa) <=> ($pb === false ? 9 : $pb);
			}
			return strcoll($names[$a] ?? $a, $names[$b] ?? $b);
		});
		$c = $o['counts'];
	?>
	<div id="fundus-ocr" data-url="<?php p($o['url']); ?>">
		<h3><?php p($l->t('Text recognition (OCR)')); ?></h3>
		<?php if (!empty($o['halt'])) { $hh = $o['halt']; ?>
			<p class="fundus-admin-halt" id="fundus-ocr-halt"><?php p($l->t('OCR stopped on %1$s after an error and is switched off: %2$s – %3$s. The file is unchanged. Check it, then switch OCR on again.', [
				\OCP\Server::get(\OCP\IDateTimeFormatter::class)->formatDateTime((int)($hh['t'] ?? 0), 'short', 'short'), trim(($hh['owner'] ?? '') . ': ' . ($hh['path'] ?? ''), ': '), (string)($hh['why'] ?? '')])); ?></p>
		<?php } ?>
		<?php if (($o['selftest']['state'] ?? '') === 'failed') { ?>
			<p class="fundus-admin-halt" id="fundus-ocr-selftest"><?php p($l->t('The OCR service failed its self-test at its start, so no PDFs are sent to it: %s. Repair the cause, then on the server: sudo systemctl restart fundus-ocr', [$o['selftest']['detail'] ?: '?'])); ?></p>
		<?php } ?>
		<?php if (($o['osd'] ?? null) === false) { ?>
			<p class="fundus-admin-warn"><?php p($l->t('Scans lying sideways cannot be turned upright: the page orientation model is missing. On the server: sudo apt install tesseract-ocr-osd')); ?></p>
		<?php } ?>
		<?php if (!$o['reachable']) { ?>
			<p class="fundus-admin-warn"><?php p($l->t('The OCR service at %s does not answer. On the server: sudo systemctl status fundus-ocr', [$o['url']])); ?></p>
		<?php } ?>
		<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-ocr-on" data-api="ocr" data-name="on"<?php if ($o['on']) { ?> checked<?php } ?>><label for="fundus-ocr-on"><?php p($l->t('Text recognition for all users')); ?></label><br>
			<em class="fundus-admin-hint"><?php p($l->t('Scanned PDFs without text get an invisible text layer when they are indexed and can then be searched. The file is replaced; the original stays in the Nextcloud version history. Pages with text stay as they are.')); ?>
			<?php if ($o['version'] !== '') { ?> <?php p($l->t('ocrmypdf %1$s at %2$s', [$o['version'], $o['url']])); ?><?php if (($o['jobs'] ?? 0) > 0) { ?> · <?php p($l->n('%n CPU core', '%n CPU cores', (int)$o['jobs'])); ?><?php } ?><?php } ?></em></p>
		<div class="fundus-admin-sub" id="fundus-ocr-sub">
			<p class="fundus-admin-row"><em class="fundus-admin-hint fundus-admin-hint-block fundus-admin-hint-flat"><?php p($l->t('Which folders are recognised and whether small scans are enlarged each user chooses in the personal settings → Fundus.')); ?></em></p>
			<p class="fundus-admin-label"><?php p($l->t('Languages of the documents')); ?></p>
			<p class="fundus-admin-langs">
			<?php foreach ($codes as $code) { $id = 'fundus-ocr-l-' . preg_replace('/[^a-z_]/', '', $code); ?>
				<span class="fundus-admin-lang"><input type="checkbox" class="checkbox" id="<?php p($id); ?>" data-api="ocr" data-name="lang.<?php p($code); ?>"<?php if (in_array($code, $o['langs'], true)) { ?> checked<?php } ?>><label for="<?php p($id); ?>"><?php p($names[$code] ?? $code); ?><?php if (!in_array($code, $o['available'], true) && $o['reachable']) { ?> (<?php p($l->t('not installed')); ?>)<?php } ?></label></span>
			<?php } ?>
			</p>
			<em class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Every further language makes the recognition slower and rather less accurate – choose only the languages that really occur in your documents. More languages: on the server the package tesseract-ocr-<code>, e.g. tesseract-ocr-fra for French.')); ?></em>
			<p class="fundus-admin-row" id="fundus-ocr-counts"
				data-queued="<?php p((string)$c['queued']); ?>" data-done="<?php p((string)$c['done']); ?>" data-hastext="<?php p((string)$c['hastext']); ?>"
				data-failed="<?php p((string)$c['failed']); ?>" data-skipped="<?php p((string)$c['skipped']); ?>"
				data-sent="<?php p((string)($c['sent'] ?? 0)); ?>" data-hour="<?php p((string)($c['hour'] ?? 0)); ?>" data-last="<?php p((string)($c['last'] ?? 0)); ?>"></p>
			<p class="fundus-admin-row" id="fundus-ocr-pace" hidden></p>
			<p class="fundus-admin-row" id="fundus-ocr-speed"<?php if (empty($o['speed'])) { ?> hidden<?php } ?>><?php if (!empty($o['speed'])) { $sp = $o['speed']; p($l->t('Speed: the last %1$s PDFs with %2$s pages took %3$s s – on average %4$s s per page', [(string)$sp['files'], (string)$sp['pages'], number_format((float)$sp['secs'], 1, ',', '.'), number_format((float)$sp['perPage'], 1, ',', '.')])); } ?></p>
			<div id="fundus-ocr-failed" data-list="<?php p((string)json_encode($o['failedList'] ?? [])); ?>" data-aside="<?php p((string)json_encode($o['aside'] ?? null)); ?>"></div>
			<p class="fundus-admin-row fundus-admin-btns"><button type="button" id="fundus-ocr-retry"<?php if ($c['failed'] === 0) { ?> hidden<?php } ?>><?php p($l->t('Try the failed ones again')); ?></button>
				<button type="button" id="fundus-ocr-zip" title="<?php p($l->t('Only the PDFs you may open yourself – your own and those shared with you – with a list of the reasons')); ?>"<?php if ($c['failed'] === 0) { ?> hidden<?php } ?>><?php p($l->t('Download the failed ones (zip)')); ?></button>
				<button type="button" id="fundus-ocr-clear" data-label="<?php p($l->t('Empty the queue')); ?>" data-ask="<?php p($l->t('Really empty the queue?')); ?>"<?php if ($c['queued'] === 0) { ?> hidden<?php } ?>><?php p($l->t('Empty the queue')); ?></button></p>
		</div>
	</div>
	<?php } ?>
	<?php if (isset($_['docRules'])) { ?>
	<div id="fundus-docrules" data-rules="<?php p((string)json_encode($_['docRules'], JSON_UNESCAPED_UNICODE)); ?>" data-labels="<?php p((string)json_encode($_['docLabels'])); ?>">
		<h3><?php p($l->t('Document types and areas')); ?></h3>
		<p class="settings-hint"><?php p($l->t('Fundus recognises what a document is (type) and what it belongs to (area) and shows it in the list, e.g. "Invoice · Craftsmen · Elektro Schulz". Words: they name the entry in a search and mark it in the name, title and first page of a document. An area also by its senders and folders – a folder is the surest rule. After a change Fundus recognises all documents anew in the background.')); ?></p>
		<h4><?php p($l->t('Document types')); ?></h4>
		<div class="fundus-dr-list fundus-scrollbox" data-kind="types"></div>
		<p class="fundus-admin-row"><button type="button" class="fundus-dr-add" data-kind="types"><?php p($l->t('Add a type')); ?></button></p>
		<h4><?php p($l->t('Areas')); ?></h4>
		<div class="fundus-dr-list fundus-scrollbox" data-kind="areas"></div>
		<p class="fundus-admin-row"><button type="button" class="fundus-dr-add" data-kind="areas"><?php p($l->t('Add an area')); ?></button></p>
	</div>
	<?php } ?>
	<p id="fundus-admin-msg" class="fundus-admin-msg" aria-live="polite"></p>
</div>
