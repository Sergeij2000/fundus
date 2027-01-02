<?php
/** @var array $_ */
/** @var \OCP\IL10N $l */
\OCP\Util::addScript('fundus', 'ask');   // the question dialog (1.2.7.10)
\OCP\Util::addScript('fundus', 'binders');
\OCP\Util::addScript('fundus', 'personal');
\OCP\Util::addStyle('fundus', 'admin');
\OCP\Util::addStyle('fundus', 'binders');   // after admin (1.3.6.53)
\OCP\Util::addTranslations('fundus');
$o = $_['ocr'];
?>
<div id="fundus-admin" class="section fundus-personal">
	<h2>Fundus</h2>
	<!-- the user's filing binders (1.2.7.1): binders, tabs and tabs below, drawn by js/personal.js -->
	<!-- settings in groups on a toned ground, as on the administration page (1.2.7.39) -->
	<section class="fundus-group" id="fundus-g-filing">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::filing()); ?><span><?php p($l->t('Filing (experimental)')); ?></span></h3>
		<!-- on or off (1.3.6.86): lib/Service/FilingSwitch.php. Off: nothing else of the filing stands here -->
		<div id="fundus-filing-switch">
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-filing-on"<?php if ($_['filing'] ?? true) { ?> checked<?php } ?>><label for="fundus-filing-on"><?php p($l->t('switch on')); ?></label><br>
				<em class="fundus-admin-hint fundus-keep"><?php p($l->t('Sorts documents into binders and tabs. This feature is still being worked on. Your files are neither moved nor changed. Switched off, your binders and rules stay stored.')); ?></em></p>
			<p id="fundus-filing-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
		<div id="fundus-binders"<?php if (!($_['filing'] ?? true)) { ?> hidden<?php } ?>>
			<!-- one view at a time (1.3.2.8, Jo: the proposals stood above the own binders and looked the same) -->
			<div class="fundus-bd-top">
			<h3><?php p($l->t('Filing binders')); ?></h3>
			<p class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Like lever arch files with index tabs: a binder per area of your life, tabs inside, and tabs below those (up to five levels). Fundus files your documents by the rules of each binder – nothing is moved, your files stay where they are. A document may stand in several binders. In the properties of a document you put it into another binder or take it out.')); ?></p>
			<div class="fundus-seg" id="fundus-bd-views" role="group" aria-label="<?php p($l->t('Filing binders')); ?>">
				<button type="button" id="fundus-bd-mine" aria-pressed="true"><?php p($l->t('My filing')); ?><span id="fundus-bd-minen"></span></button>
				<button type="button" id="fundus-bd-propose" aria-pressed="false"<?php if (!($_['template'] ?? true)) { ?> disabled title="<?php p($l->t('No template is offered to this account. You can still create filing binders of your own with “New filing binder”.')); ?>"<?php } ?>><?php p($l->t('Proposals')); ?></button>
			</div>
			</div>
			<div id="fundus-bd-proposal" class="fundus-bd-proposal" hidden></div>
			<div id="fundus-bd-own-view">
			<p class="fundus-bd-savedbar" role="status"><span id="fundus-bd-saved" class="fundus-bd-savedmsg"></span></p>
			<div id="fundus-bd-tree" class="fundus-bd-tree"></div>
			<p class="fundus-admin-row fundus-bd-actions">
				<button type="button" id="fundus-bd-add"><?php p($l->t('New filing binder')); ?></button>
				<button type="button" id="fundus-bd-reset" title="<?php p($l->t('Removes all your filing binders and tabs and what you filed by hand – your files stay untouched. Then the proposal opens.')); ?>"><?php p($l->t('Reset filing …')); ?></button>
				<!-- the structure as a file (1.2.7.55): the same form as the administrator's template, either way -->
				<button type="button" id="fundus-bd-export" title="<?php p($l->t('Your filing binders and tabs with their rules as a JSON file – the administrator can also take it as the template.')); ?>"><?php p($l->t('Export filing')); ?></button>
				<button type="button" id="fundus-bd-import" title="<?php p($l->t('Takes the binders and tabs from a file – your own or the administrator’s template – in place of yours.')); ?>"><?php p($l->t('Import filing …')); ?></button>
				<input type="file" id="fundus-bd-importfile" accept="application/json,.json" hidden>
				<span id="fundus-bd-inbox" class="fundus-bd-inbox"></span>
			</p>
			<p id="fundus-bd-neverall" class="fundus-bd-neverall" hidden></p>
			</div>
			<p id="fundus-bd-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
	</section>
	<?php if ($o !== null || $_['mail'] !== null) { ?>
	<section class="fundus-group" id="fundus-g-collect">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::collect()); ?><span><?php p($l->t('Collecting')); ?></span></h3>
		<?php if ($o !== null) { ?>
		<div id="fundus-my-ocr">
			<h3><?php p($l->t('Text recognition (OCR)')); ?></h3>
			<?php if (empty($o['adminOn'])) { ?>
				<p class="fundus-admin-warn"><?php p($l->t('Text recognition is switched off by the administrator at the moment. Your choice applies once it is on again.')); ?></p>
			<?php } ?>
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-my-on" data-name="on"<?php if ($o['on']) { ?> checked<?php } ?>><label for="fundus-my-on"><?php p($l->t('Recognise text in my scanned PDFs')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('Scanned PDFs without text get an invisible text layer and can then be searched. The file is replaced; the original stays in the version history.')); ?></em></p>
			<div class="fundus-admin-sub" id="fundus-my-sub">
				<p class="fundus-admin-row">
					<label for="fundus-my-folders" class="fundus-admin-label"><?php p($l->t('Recognise in these folders')); ?></label><br>
					<input type="text" id="fundus-my-folders" data-name="folders" value="<?php p(implode('; ', $o['folders'])); ?>" placeholder="/" spellcheck="false" autocapitalize="off"><br>
					<em class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Folders in your files, separated by ; or , – e.g. /Scans; /Work. Their subfolders count too. / = all your files.')); ?></em>
					<label for="fundus-my-skip" class="fundus-admin-label"><?php p($l->t('Leave out these folders')); ?></label><br>
					<input type="text" id="fundus-my-skip" data-name="skip" value="<?php p(implode('; ', $o['skip'])); ?>" placeholder="/Musik; /Fotos" spellcheck="false" autocapitalize="off"><br>
					<em class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Folders whose PDFs are not recognised, separated by ; or , – e.g. /Musik; /Fotos. Their subfolders are left out too.')); ?></em>
				</p>
				<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-my-over" data-name="oversample"<?php if (!empty($o['oversample'])) { ?> checked<?php } ?>><label for="fundus-my-over"><?php p($l->t('Enlarge small scans (more accurate, slower)')); ?></label><br>
					<em class="fundus-admin-hint"><?php p($l->t('Pages are recognised at 400 dpi – helps with phone photos and small scans. The pictures in the PDF stay as they are.')); ?></em></p>
			</div>
			<p id="fundus-my-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
		<?php } ?>
		<?php if ($_['mail'] !== null) { ?>
		<div id="fundus-mail" data-accounts="<?php p((string)json_encode($_['mail'])); ?>">
			<h3><?php p($l->t('E-mail accounts')); ?></h3>
			<p class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Fundus indexes the mails of these accounts (sender, recipients, subject, text – no attachments), so you find them with the Fundus search. The mail itself is fetched from the mail server when you open it, and then counts as read there. For Gmail and iCloud use an app password.')); ?></p>
			<div id="fundus-mail-list"></div>
			<p class="fundus-admin-row"><button type="button" id="fundus-mail-add"><?php p($l->t('Add account')); ?></button></p>
			<form id="fundus-mail-form" class="fundus-mail-form" hidden autocomplete="off" novalidate>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-label"><?php p($l->t('Name')); ?></label><br>
					<input type="text" id="fundus-mail-label" name="label" placeholder="<?php p($l->t('e.g. Private')); ?>" maxlength="100"></p>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-host"><?php p($l->t('IMAP server')); ?></label><br>
					<input type="text" id="fundus-mail-host" name="host" placeholder="imap.example.com" spellcheck="false" autocapitalize="off" required>
					<select id="fundus-mail-security" name="security">
						<option value="ssl">SSL/TLS</option>
						<option value="starttls">STARTTLS</option>
						<option value="none"><?php p($l->t('none (local network only)')); ?></option>
					</select>
					<input type="number" id="fundus-mail-port" name="port" min="1" max="65535" value="993" class="fundus-mail-port"></p>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-user"><?php p($l->t('User name')); ?></label><br>
					<input type="text" id="fundus-mail-user" name="mailuser" spellcheck="false" autocapitalize="off" autocomplete="off" required></p>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-pass"><?php p($l->t('Password')); ?></label><br>
					<input type="text" id="fundus-mail-pass" class="fundus-secret" data-fundus-secret="1" name="mailsecret" autocomplete="off"></p>
				<p class="fundus-admin-row"><button type="button" id="fundus-mail-test"><?php p($l->t('Fetch folder list')); ?></button></p>
				<div id="fundus-mail-ptr" class="fundus-mail-ptr" aria-hidden="true"><span></span></div>
				<div id="fundus-mail-folders" class="fundus-mail-folders" hidden>
					<p class="fundus-admin-label"><?php p($l->t('Index these folders')); ?></p>
					<div id="fundus-mail-folderlist"></div>
				</div>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-spam"><?php p($l->t('Spam folder')); ?></label><br>
					<select id="fundus-mail-spam"></select><br>
					<em class="fundus-admin-hint"><?php p($l->t('Drag a mail in the list to the right to move it there. “Fetch folder list” offers all folders of the account.')); ?></em></p>
				<p class="fundus-admin-row"><span class="fundus-admin-label" id="fundus-acct-period-label"><?php p($l->t('Only mails of the last … days')); ?></span><br>
					<!-- the period for mails of this account (1.1.7.3, Jo); × sets it back to all. A number field whose
					     name, id and label link say nothing of mail (1.1.8.31, Jo): Safari offered mail addresses to fill in -->
					<span class="fundus-days"><input type="number" id="fundus-acct-period" min="1" max="99999" step="1" inputmode="numeric" autocomplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" aria-labelledby="fundus-acct-period-label" placeholder="<?php p($l->t('all')); ?>"><button type="button" id="fundus-mail-days-x" class="fundus-days-x" title="<?php p($l->t('All mails')); ?>" aria-label="<?php p($l->t('All mails')); ?>" hidden>×</button></span><br>
					<em class="fundus-admin-hint"><?php p($l->t('Empty: all mails. Older mails are not fetched; those already in the index leave it at the next mail run.')); ?></em></p>
				<p class="fundus-admin-row"><button type="submit" class="primary" id="fundus-mail-save"><?php p($l->t('Save')); ?></button>
					<button type="button" id="fundus-mail-cancel"><?php p($l->t('Cancel')); ?></button></p>
			</form>
			<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-mail-view"><?php p($l->t('A mail opens in')); ?></label><br>
				<select id="fundus-mail-view">
					<?php foreach (['auto' => $l->t('HTML – after a search the text with the search words marked'), 'html' => $l->t('HTML'), 'text' => $l->t('Text')] as $v => $label) { ?>
					<option value="<?php p($v); ?>"<?php if (($_['mailView'] ?? 'auto') === $v) { ?> selected<?php } ?>><?php p($label); ?></option>
					<?php } ?>
				</select><br>
				<em class="fundus-admin-hint"><?php p($l->t('Switch any time in the mail with “HTML” or “Text”.')); ?></em></p>
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-mail-images"<?php if (!empty($_['mailImages'])) { ?> checked<?php } ?>><label for="fundus-mail-images"><?php p($l->t('Load pictures from the internet in mails at once')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('The sender then learns that you opened the mail (not your device or place – Fundus fetches the pictures). Off: a button in the mail loads them.')); ?></em></p>
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-mail-delete"<?php if (!empty($_['mailDelete'])) { ?> checked<?php } ?>><label for="fundus-mail-delete"><?php p($l->t('Mails can be deleted in the Fundus list')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('Drag a mail in the list to the left, as a clip. It goes into the trash folder of the mail server and is restorable there. A mail already in the trash folder stays – delete it for good in your mail program.')); ?></em></p>
			<p id="fundus-mail-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
		<?php } ?>
	</section>
	<?php } ?>
	<!-- the private area (1.2.7.86): drawn by js/personal.js -->
	<section class="fundus-group" id="fundus-g-private">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::privacy()); ?><span><?php p($l->t('Private area')); ?></span></h3>
		<div id="fundus-private">
			<p class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Files in your private folders and files you marked private (in their properties) are left out of Fundus – list, search, filing and its numbers – while the private area is locked. You unlock it with your password in the filter – the pill “Private” with the lock; it locks again by itself with the pill’s ×, or after the chosen time without use. Only in Fundus: Nextcloud’s own apps (Files, Photos) still show these files.')); ?></p>
			<p class="fundus-admin-row"><span id="fundus-pv-state" class="fundus-pv-state"></span></p>
			<p class="fundus-admin-row fundus-pv-actions">
				<button type="button" id="fundus-pv-pin" hidden><?php p($l->t('Set password …')); ?></button>
				<button type="button" id="fundus-pv-unlock" hidden><?php p($l->t('Unlock …')); ?></button>
				<button type="button" id="fundus-pv-lock" hidden><?php p($l->t('Lock now')); ?></button>
				<button type="button" id="fundus-pv-forget" hidden><?php p($l->t('Password forgotten …')); ?></button>
			</p>
			<!-- only while unlocked, or without a password (1.2.7.94, Jo: locked, nothing but the way to unlock) -->
			<div id="fundus-pv-open" class="fundus-pv-open" hidden>
				<div id="fundus-pv-folders"></div>
				<!-- the user's own folders never filed: only while there are any (1.3.5.12, Jo; rules in 00-personal.js) -->
				<div id="fundus-bd-never" class="fundus-bd-never" hidden></div>
				<p class="fundus-admin-row"><label class="fundus-admin-label" for="fundus-pv-minutes"><?php p($l->t('Locks again after')); ?></label><br>
					<select id="fundus-pv-minutes">
						<?php foreach ([5, 10, 30, 60] as $m) { ?>
						<option value="<?php p((string)$m); ?>"><?php p($l->t('%s minutes without use', [(string)$m]))   /* Nextcloud's t(): %s, not {n} (1.2.7.87) */; ?></option>
						<?php } ?>
					</select></p>
			</div>
			<p id="fundus-pv-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
	</section>
	<section class="fundus-group" id="fundus-g-media">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::media()); ?><span><?php p($l->t('Photos and music')); ?></span></h3>
		<div id="fundus-net" data-geocode="<?php p(!empty($_['geocode']) ? '1' : '0'); ?>" data-covers="<?php p(!empty($_['covers']) ? '1' : '0'); ?>">
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-my-geo" data-url="geocode"<?php if (!empty($_['geocode'])) { ?> checked<?php } ?><?php if (empty($_['netGeocode'])) { ?> disabled<?php } ?>><label for="fundus-my-geo"><?php p($l->t('Place names')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('Photos with coordinates only: look up the place name at OpenStreetMap. Only the coordinates are sent.')); ?></em>
				<?php if (empty($_['netGeocode'])) { ?><br><em class="fundus-admin-hint"><?php p($l->t('Switched off by the administrator')); ?></em><?php } ?></p>
			<p class="fundus-admin-row"><input type="checkbox" class="checkbox" id="fundus-my-covers" data-url="covers"<?php if (!empty($_['covers'])) { ?> checked<?php } ?><?php if (empty($_['netCovers'])) { ?> disabled<?php } ?>><label for="fundus-my-covers"><?php p($l->t('Album covers from the internet')); ?></label><br>
				<em class="fundus-admin-hint"><?php p($l->t('Albums without a cover in their files: look it up in the background at the services the administrator allows (MusicBrainz, Deezer, Apple). Only album name and artist are sent.')); ?></em>
				<?php if (empty($_['netCovers'])) { ?><br><em class="fundus-admin-hint"><?php p($l->t('Switched off by the administrator')); ?></em><?php } ?></p>
			<div id="fundus-covstats" class="fa-covstats" hidden></div>
			<p id="fundus-net-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
	</section>
	<!-- what Fundus reads (1.3.3.18): both came from the menu of the old Fundus page, which now shows the app itself.
	     Drawn by src/js/personal/01-reading.js -->
	<section class="fundus-group" id="fundus-g-reading">
		<h3 class="fundus-group-h"><?php print_unescaped(\OCA\Fundus\Settings\Icons::reading()); ?><span><?php p($l->t('Files Fundus reads')); ?></span></h3>
		<div id="fundus-reading">
			<h3><?php p($l->t('Re-read files')); ?></h3>
			<p class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('Fundus notices new and changed files by itself. If something is missing in the search all the same, have all your files gone through once more – this runs in the background.')); ?></p>
			<p class="fundus-admin-row"><button type="button" id="fundus-rd-rescan"><?php p($l->t('Re-read files')); ?></button></p>
			<p id="fundus-rd-rescanmsg" class="fundus-admin-msg" aria-live="polite"></p>
			<h3><label for="fundus-rd-text"><?php p($l->t('Do not read these files')); ?></label></h3>
			<p class="fundus-admin-hint fundus-admin-hint-block"><?php p($l->t('One pattern per line. * stands for any characters, ? for one character, # starts a comment. A pattern applies to file names and to folder names (the whole folder is skipped); with / it means a path part, e.g. Archive/Old. Upper and lower case do not matter.')); ?></p>
			<textarea id="fundus-rd-text" class="fundus-rd-text" rows="10" spellcheck="false" autocapitalize="off" readonly></textarea>
			<p class="fundus-admin-row">
				<button type="button" class="primary" id="fundus-rd-save" disabled><?php p($l->t('Save')); ?></button>
				<button type="button" id="fundus-rd-defaults" disabled><?php p($l->t('Restore defaults')); ?></button>
			</p>
			<p id="fundus-rd-msg" class="fundus-admin-msg" aria-live="polite"></p>
		</div>
	</section>
</div>
