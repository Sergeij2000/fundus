<?php
/** @var array $_ */
/** @var \OCP\IL10N $l */
\OCP\Util::addScript('fundus', 'ask');   // the question dialog (1.2.7.10)
\OCP\Util::addScript('fundus', 'binders');
\OCP\Util::addScript('fundus', 'admin');
\OCP\Util::addStyle('fundus', 'admin');
\OCP\Util::addTranslations('fundus');
$n = $_['net'];
// $keep: a hint that tells a state ("Off: …"), shown, not behind ⓘ (1.2.7.69)
$box = function (string $id, string $name, bool $on, string $label, string $hint = '', bool $keep = false) {
	echo '<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="' . $id . '" data-name="' . $name . '"'
		. ($on ? ' checked' : '') . '><label for="' . $id . '">' . htmlspecialchars($label) . '</label>'
		. ($hint !== '' ? '<br><em class="fundus-admin-hint' . ($keep ? ' fundus-keep' : '') . '">' . htmlspecialchars($hint) . '</em>' : '') . '</p>';
};
?>
<div id="fundus-admin" class="section">
	<h2>Fundus</h2>
	<?php $in = $_['installed'] ?? []; if (($in['version'] ?? '') !== '') { ?>
	<p class="settings-hint" id="fundus-installed"><?php p($in['at'] !== '' ? $l->t('Installed: version %1$s on %2$s', [$in['version'], $in['at']]) : $l->t('Installed: version %s', [$in['version']])); ?></p>
	<?php } ?>
	<!-- settings in groups on a toned ground, as in Chrome (1.2.7.39, Jo: variant C, the Fundus tone) -->
	<section class="fundus-group" id="fundus-g-filing">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::filing()); ?><span><?php p($l->t('Filing')); ?></span></h3>
		<!-- the template of the filing binders every user starts from (1.2.7.4), drawn by js/admin.js with js/binders.js; the document types below it (1.2.7.5) -->
		<div id="fundus-bt" data-labels="<?php p((string)json_encode($_['docLabels'] ?? [])); ?>">
			<!-- four parts, each for one question (1.3.1.11, Jo): who may take which template, change one, what holds for all, the document types -->
			<div id="fundus-bt-offer" class="fundus-bt-part">
				<h4><?php p($l->t('Offer templates')); ?></h4>
				<p class="settings-hint"><?php p($l->t('Ticked templates are offered to the users, to all or only to certain groups. Each account chooses on its personal Fundus page which one it takes its proposals from. The templates work as they are – you do not have to do anything here.')); ?></p>
				<!-- the list (1.3.1.9): offered or not, to whom; drawn by js/admin.js -->
				<div id="fundus-bt-list" class="fundus-tl"></div>
				<p class="fundus-admin-row fundus-base-row"><label for="fundus-bt-preset"><?php p($l->t('Chosen beforehand as long as a user has not chosen')); ?></label> <select id="fundus-bt-preset" disabled></select>
					<br><em class="fundus-admin-hint"><?php p($l->t('Whoever may not take this one finds the first template offered to him.')); ?></em></p>
				<p id="fundus-bt-msg-offer" class="fundus-admin-msg" aria-live="polite"></p>
			</div>
			<div id="fundus-bt-edit" class="fundus-bt-part">
				<h4><?php p($l->t('Change a template')); ?></h4>
				<p class="settings-hint"><?php p($l->t('The filing binders Fundus proposes to the users of this cloud: binders, tabs and tabs below, each with its rules. A user takes over what suits him on his personal Fundus page (“Proposals …”) and changes it there as he likes. ✱ marks binders whose tabs Fundus makes from each user’s documents – a tab per number plate, sender, shop or supplier.')); ?> <?php p($l->t('Tabs per sender only from papers of a known kind, three at least, never the user’s own name.')); ?> <?php p($l->t('A folder in a rule is passed on only to users who have the same folder themselves. Names, words and senders are seen by all.')); ?></p>
				<p class="fundus-admin-row fundus-base-row"><label for="fundus-bt-base"><?php p($l->t('Template')); ?></label> <select id="fundus-bt-base"></select>
					<button type="button" id="fundus-bt-new"><?php p($l->t('New template …')); ?></button></p>
				<p id="fundus-bt-baseinfo" class="settings-hint fundus-meta"></p>
				<p id="fundus-bt-newer" class="fundus-bt-newer" hidden></p>
				<div id="fundus-bt-tree" class="fundus-bd-tree"></div>
				<p class="fundus-admin-row fundus-bd-actions">
					<button type="button" id="fundus-bt-add"><?php p($l->t('New filing binder')); ?></button>
					<button type="button" id="fundus-bt-original" disabled><?php p($l->t('Back to the original …')); ?></button>
					<button type="button" id="fundus-bt-rename" hidden><?php p($l->t('Rename …')); ?></button>
					<button type="button" id="fundus-bt-remove" hidden><?php p($l->t('Delete template …')); ?></button>
				</p>
				<p id="fundus-bt-msg" class="fundus-admin-msg" aria-live="polite"></p>
			</div>
			<!-- how the words of the binders are looked for (1.2.7.32): drawn into place by js/admin.js -->
			<div id="fundus-bt-how" class="fundus-bt-how fundus-bt-part" hidden>
				<h4><?php p($l->t('How Fundus files')); ?></h4>
				<p class="settings-hint"><?php p($l->t('For all users and all templates.')); ?></p>
				<p class="fundus-admin-row"><input type="radio" class="radio" name="fundus-bt-where" id="fundus-bt-where-head" value="head"><label for="fundus-bt-where-head"><?php p($l->t('Look for words only in the head: file name, title, beginning of the first page')); ?></label></p>
				<p class="fundus-admin-row"><input type="radio" class="radio" name="fundus-bt-where" id="fundus-bt-where-all" value="all"><label for="fundus-bt-where-all"><?php p($l->t('in the whole text (as before)')); ?></label></p>
				<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-bt-doubt"><label for="fundus-bt-doubt"><?php p($l->t('In doubt leave it in the inbox')); ?></label><br>
					<em class="fundus-admin-hint"><?php p($l->t('A word alone is enough only in the file name or title. Otherwise a second sign is needed: another word of the binder or a document type it asks for. Senders and folders are always enough.')); ?></em></p>
				<div id="fundus-bt-never" class="fundus-bt-never"></div>
				<p class="fundus-admin-row fundus-bt-ownrow">
					<label for="fundus-bt-own"><?php p($l->t('Own mail addresses and domains')); ?></label>
					<input type="text" id="fundus-bt-own" spellcheck="false" autocapitalize="off" placeholder="<?php p($l->t('e.g. info@firma.de; @firma.de – separated by ;')); ?>">
					<br><em class="fundus-admin-hint"><?php p($l->t('What comes from these addresses is outgoing (own invoices, offers, letters …): {own} among the senders of a rule stands for them.')); ?></em>
				</p>
				<p id="fundus-bt-msg-how" class="fundus-admin-msg" aria-live="polite"></p>
			</div>
			<?php if (isset($_['docRules'])) { ?>
			<!-- the document types (1.2.6.38), below the template since 1.2.7.5 and folded away: rarely changed -->
			<div id="fundus-docrules" data-rules="<?php p((string)json_encode($_['docRules'], JSON_UNESCAPED_UNICODE)); ?>" data-labels="<?php p((string)json_encode($_['docLabels'])); ?>" data-meta="<?php p((string)json_encode($_['docRulesMeta'] ?? (object)[])); ?>">
				<h4 class="fundus-fold-h"><button type="button" id="fundus-dr-fold" class="fundus-fold-btn" aria-expanded="false" aria-controls="fundus-dr-body"><span class="fundus-fold-arrow" aria-hidden="true">▸</span> <?php p($l->t('Document types')); ?> <span id="fundus-dr-count" class="fundus-fold-count"></span></button></h4>
				<p id="fundus-dr-meta" class="settings-hint fundus-meta" hidden></p>
				<div id="fundus-dr-body" hidden>
					<p class="settings-hint"><?php p($l->t('Fundus recognises what a document is (invoice, contract, notice …) and shows it in the list. Words: they name the type in a search and mark it in the name, title and first page of a document. The types serve the rules of the filing binders too. After a change Fundus recognises all documents anew in the background.')); ?></p>
					<div class="fundus-dr-list fundus-scrollbox" data-kind="types"></div>
					<p class="fundus-admin-row"><button type="button" class="fundus-dr-add" data-kind="types"><?php p($l->t('Add a type')); ?></button></p>
				</div>
			</div>
			<?php } ?>
		</div>
	</section>
	<section class="fundus-group" id="fundus-g-ai">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::ai()); ?><span><?php p($l->t('AI')); ?></span></h3>
		<!-- AI for the filing's rules (1.2.7.15): drawn by js/admin.js from /api/admin/ai -->
		<div id="fundus-ai" class="fundus-ai">
			<!-- folded like the document types (1.2.7.19, Jo: the administration as simple as the app) -->
			<h3 class="fundus-fold-h"><button type="button" id="fundus-ai-fold" class="fundus-fold-btn" aria-expanded="false" aria-controls="fundus-ai-fbody"><span class="fundus-fold-arrow" aria-hidden="true">▸</span> <?php p($l->t('AI for the document types and the filing')); ?></button></h3>
			<div id="fundus-ai-fbody" hidden>
				<p class="settings-hint"><?php p($l->t('An AI reads samples of your documents and proposes better words for the document types, better rules for the template above and new binders and tabs where papers have no place. Recognising and filing stay Fundus’ own work, quick and to be followed; only the beginning of each sampled document is sent.')); ?></p>
				<div id="fundus-ai-body"></div>
			</div>
		</div>
	</section>
	<section class="fundus-group" id="fundus-g-collect">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::collect()); ?><span><?php p($l->t('Collecting')); ?></span></h3>
		<h3><?php p($l->t('E-mail accounts')); ?></h3>
		<?php $box('fundus-mail', 'mail', !empty($n['mail']), $l->t('Allow e-mail accounts (IMAP)'), $l->t('Users can connect their mailboxes in the personal settings. Fundus then connects to their mail servers and keeps an index of the mails (sender, recipients, subject, text – no attachments) in the database; the mail itself is fetched when it is opened. Passwords are stored encrypted.')); ?>
		<?php // text recognition and video stills: what is missing, with the command for this server (1.2.7.108)
		$su = $_['setup'] ?? ['state' => '', 'command' => ''];
		$setup = function () use ($su, $l) { ?>
			<div class="fundus-setup">
				<p class="fundus-setup-do"><?php p($l->t('Run this command once in a terminal on the server, then reload this page:')); ?></p>
				<div class="fundus-setup-cmd"><code id="fundus-setup-cmd"><?php p($su['command']); ?></code><button type="button" id="fundus-setup-copy"><?php p($l->t('Copy')); ?></button></div>
			</div>
		<?php };
		if ($su['state'] === 'none') { ?>
		<div id="fundus-setup" data-state="none">
			<h3><?php p($l->t('Text recognition (OCR) and video stills')); ?></h3>
			<p class="settings-hint"><?php p($l->t('The command installs free programs (ocrmypdf, tesseract, ffmpeg) and a small service on your server that only this Nextcloud can reach. Nothing goes to the internet. It is made for Debian and Ubuntu; on other systems install the programs with the package manager there and run the second part. The App Store cannot do this, because it may not install programs. On a rented Nextcloud without access to the server it is not possible.')); ?></p>
			<p class="fundus-setup-state"><?php p($l->t('Not set up yet. Fundus works without it: scans without text are then found by their name only, and videos show a symbol instead of a picture.')); ?></p>
			<?php $setup(); ?>
		</div>
		<?php } ?>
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
			<?php if ($su['state'] === 'old' || $su['state'] === 'ffmpeg') { ?>
			<div id="fundus-setup" data-state="<?php p($su['state']); ?>">
				<p class="fundus-setup-state"><?php p($su['state'] === 'old' ? $l->t('The OCR service on the server is older than this Fundus. Please update it.')
					: $l->t('Videos show a symbol instead of a picture, because ffmpeg is missing on the server.')); ?></p>
				<?php $setup(); ?>
			</div>
			<?php } ?>
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-ocr-on" data-api="ocr" data-name="on"<?php if ($o['on']) { ?> checked<?php } ?>><label for="fundus-ocr-on"><?php p($l->t('Text recognition for all users')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('Scanned PDFs without text get an invisible text layer when they are indexed and can then be searched. The file is replaced; the original stays in the Nextcloud version history. Pages with text stay as they are.')); ?> <?php p($l->t('Which folders are recognised and whether small scans are enlarged each user chooses in the personal settings → Fundus.')); ?>
				<?php if ($o['version'] !== '') { ?> <?php p($l->t('ocrmypdf %1$s at %2$s', [$o['version'], $o['url']])); ?><?php if (($o['jobs'] ?? 0) > 0) { ?> · <?php p($l->n('%n CPU core', '%n CPU cores', (int)$o['jobs'])); ?><?php } ?><?php } ?></em></p>
			<div class="fundus-admin-sub" id="fundus-ocr-sub">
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
	</section>
	<section class="fundus-group" id="fundus-g-service">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::service()); ?><span><?php p($l->t('Service and storage')); ?></span></h3>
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
		<?php $box('fundus-net', 'net', $n['net'], $l->t('Allow internet services'), $l->t('Off: Fundus connects to no service on the internet.'), true); ?>
		<div class="fundus-admin-sub" id="fundus-net-sub">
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
	</section>
	<p id="fundus-admin-msg" class="fundus-admin-msg" aria-live="polite"></p>
</div>
