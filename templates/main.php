<?php
/** @var \OCP\IL10N $l */
/** @var array $_ */
// Fundus' own language rule (LangService) instead of Nextcloud's language alone
$l = $_['l10n'] ?? $l;
?>
<div id="app-content">
	<div id="fundus" data-photo-rule="<?php p(\OCA\Fundus\Service\CollectService::EMBED_W . ',' . \OCA\Fundus\Service\CollectService::EMBED_H . ',' . \OCA\Fundus\Service\CollectService::EMBED_Q); ?>" class="fundus" lang="<?php p($_['lang'] ?? 'de'); ?>" data-filter-default="<?php p($_['filterDefault'] ?? 'null'); ?>" data-filter-presets="<?php p($_['filterPresets'] ?? '[]'); ?>"
		data-lang="<?php p($_['lang'] ?? 'de'); ?>"
		data-mmversion="<?php p($_['mmVersion'] ?? ''); ?>"
		data-insta360="<?php p(!empty($_['insta360']) ? '1' : '0'); ?>"
		data-insta360-embed="<?php p($_['insta360embed'] ?? ''); ?>"
		data-lang-choice="<?php p($_['langChoice'] ?? 'auto'); ?>"
		data-geocode="<?php p(!empty($_['geocode']) ? '1' : '0'); ?>"
		data-l10n="<?php p(json_encode($_['l10nMap'] ?? new \stdClass(), JSON_UNESCAPED_UNICODE)); ?>"
		data-minimark="<?php p($_['minimarkUrl']); ?>"
		data-dav="<?php p($_['davRoot']); ?>"
		data-status="<?php p($_['initialStatus']); ?>">
		<header class="fundus-head">
			<div class="fundus-searchrow">
				<span class="fundus-clearbox fundus-qbox">
				<input id="fundus-q" class="fundus-q" type="search" autocomplete="off" spellcheck="false"
					placeholder="<?php p($l->t('Search in Fundus …')); ?>"
					title="<?php p($l->t('All words must occur. "Text in quotes" = exactly these words in this order. Wildcards: * any characters, ? one character – e.g. rech*, m?ller, IMG_*.jpg')); ?> <?php p($l->t('A single ? shows all search inputs.')); ?>"
					aria-label="<?php p($l->t('Search')); ?>">
					<button type="button" class="fundus-iconbtn fundus-clearbtn" data-for="fundus-q" hidden
						title="<?php p($l->t('Clear search')); ?>" aria-label="<?php p($l->t('Clear search')); ?>">×</button>
				</span>
				<button id="fundus-filter-toggle" type="button" class="fundus-btn fundus-iconbtn2 fundus-filtertoggle"
					aria-expanded="false" aria-controls="fundus-filters"
					title="<?php p($l->t('Show or hide filters')); ?>" aria-label="<?php p($l->t('Filter')); ?>">
					<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>
					<svg class="fundus-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>
					<span id="fundus-filter-count" class="fundus-filtercount" hidden></span>
				</button>
				<button id="fundus-collect-btn" type="button" class="fundus-btn fundus-iconbtn2 fundus-collectbtn"
					aria-label="<?php p($l->t('Collect')); ?>"
					title="<?php p($l->t('Collect a note, link, clip, web page or document into a binder')); ?>">
					<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>
				</button>
				<span class="fundus-menuwrap">
					<button id="fundus-menu-btn" type="button" class="fundus-btn fundus-iconbtn2" aria-haspopup="menu" aria-expanded="false"
						aria-controls="fundus-menu" title="<?php p($l->t('More')); ?>" aria-label="<?php p($l->t('More')); ?>">
						<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
					</button>
					<div id="fundus-menu" class="fundus-menu" role="menu" hidden>
						<button id="fundus-bm-open" type="button" class="fundus-menuitem" role="menuitem"
							title="<?php p($l->t('Bookmark and iOS shortcut for collecting web pages')); ?>"><?php p($l->t('Manage “Fundus+”')); ?></button>
						<a id="fundus-app-link" class="fundus-menuitem" role="menuitem" href="<?php p($_['appUrl']); ?>" target="_blank" rel="noopener"
							title="<?php p($l->t('Open Fundus as its own app (to install on iPhone, iPad or Mac)')); ?>"><?php p($l->t('Open or install Fundus in the browser')); ?></a>
						<button id="fundus-rescan" type="button" class="fundus-menuitem" role="menuitem"
							title="<?php p($l->t('Update the index')); ?>"><?php p($l->t('Re-read files')); ?></button>
						<button id="fundus-excl-open" type="button" class="fundus-menuitem" role="menuitem"
							title="<?php p($l->t('Files and folders Fundus should not read')); ?>"><?php p($l->t('Exclusions …')); ?></button>
						<button id="fundus-help-open" type="button" class="fundus-menuitem" role="menuitem"><?php p($l->t('Help')); ?></button>
						<div class="fundus-menusep" role="separator"></div>
						<div class="fundus-menulabel" title="<?php p($l->t('Automatic: German only when Nextcloud and this device are set to German')); ?>"><?php p($l->t('Language')); ?></div>
						<button type="button" class="fundus-menuitem fundus-langitem" role="menuitemradio" data-lang="auto"
							title="<?php p($l->t('Automatic: German only when Nextcloud and this device are set to German')); ?>"><?php p($l->t('Automatic')); ?></button>
						<button type="button" class="fundus-menuitem fundus-langitem" role="menuitemradio" data-lang="de" lang="de"
							title="<?php p($l->t('Fundus always in German')); ?>">Deutsch</button>
						<button type="button" class="fundus-menuitem fundus-langitem" role="menuitemradio" data-lang="en" lang="en"
							title="<?php p($l->t('Fundus always in English')); ?>">English</button>
						<div class="fundus-menusep" role="separator"></div>
						<a class="fundus-menuitem" role="menuitem" href="<?php p($_['settings'] ?? ''); ?>"
							title="<?php p($l->t('Filing binders, place names, album covers, e-mail accounts, text recognition')); ?>"><?php p($l->t('Settings')); ?></a>
					</div>
				</span>
			</div>
			<div id="fundus-filters" class="fundus-filters">
				<div class="fundus-field fundus-typefield">
					<span><?php p($l->t('Type')); ?></span>
					<input id="fundus-type" type="hidden" value="">
					<input id="fundus-afield" type="hidden" value="">
					<input id="fundus-fav" type="hidden" value="">
					<input id="fundus-album" type="hidden" value="">
					<input id="fundus-albumname" type="hidden" value="">
					<button id="fundus-type-btn" type="button" class="fundus-typebtn" aria-haspopup="true" aria-expanded="false"
						aria-controls="fundus-type-menu" title="<?php p($l->t('Several possible')); ?>"><span id="fundus-type-label"></span></button>
					<div id="fundus-type-menu" class="fundus-typemenu" hidden>
						<label class="fundus-typeitem"><input type="checkbox" value=""><span><?php p($l->t('All')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="pinned"><span><?php p($l->t('Favorites')); ?></span></label>
						<!-- below "Favorites" (1.1.1.63), as the music tags: at the top of the list or favourites only -->
						<label class="fundus-afielditem fundus-favitem fundus-afield-shut" data-fav=""><input type="checkbox" value="" tabindex="-1"><span><?php p($l->t('At the top of the list')); ?></span></label>
						<label class="fundus-afielditem fundus-favitem fundus-afield-shut" data-fav="only"><input type="checkbox" value="only" tabindex="-1"><span><?php p($l->t('Favorites only')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="folder"><span><?php p($l->t('Folders')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="names"><span><?php p($l->t('File names')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="ocr"><span>OCR</span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="clip"><span>Clip</span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="pdf"><span>PDF</span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="office"><span><?php p($l->t('Office')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="text"><span><?php p($l->t('Text & Markdown')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="code"><span><?php p($l->t('Code')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="media"><span><?php p($l->t('Images & videos')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="audio"><span><?php p($l->t('Music & audio')); ?></span></label>
						<!-- music: the words only in one of its tags (1.1.0.66), right after it, open while it is ticked -->
						<label class="fundus-afielditem fundus-afield-shut" data-afield="artist"><input type="checkbox" value="artist" tabindex="-1"><span><?php p($l->t('Artist')); ?></span></label>
						<label class="fundus-afielditem fundus-afield-shut" data-afield="album"><input type="checkbox" value="album" tabindex="-1"><span><?php p($l->t('Album')); ?></span></label>
						<label class="fundus-afielditem fundus-afield-shut" data-afield="title"><input type="checkbox" value="title" tabindex="-1"><span><?php p($l->t('Title')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="mail"><span><?php p($l->t('E-mail')); ?></span></label>
						<!-- "Not read" (1.1.8.29, as in the app): only for mails, right after "E-mail", open while it is ticked -->
						<label class="fundus-afielditem fundus-unreaditem fundus-afield-shut"><input type="checkbox" value="unread" tabindex="-1"><span><?php p($l->t('Not read')); ?></span></label>
						<label class="fundus-typeitem"><input type="checkbox" value="other"><span><?php p($l->t('Other')); ?></span></label>
					</div>
				</div>
				<label><span><?php p($l->t('Folder')); ?></span>
					<span class="fundus-folderbox fundus-clearbox">
						<input id="fundus-folder" type="text" placeholder="<?php p($l->t('All folders')); ?>" spellcheck="false">
						<button id="fundus-folder-clear" type="button" class="fundus-iconbtn fundus-clearbtn" data-for="fundus-folder" hidden
							title="<?php p($l->t('All folders')); ?>" aria-label="<?php p($l->t('All folders')); ?>">×</button>
						<button id="fundus-folder-pick" type="button" class="fundus-iconbtn fundus-pickbtn"
							title="<?php p($l->t('Choose folder …')); ?>" aria-label="<?php p($l->t('Choose folder …')); ?>">
							<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/></svg>
						</button>
					</span>
				</label>
				<label><span><?php p($l->t('Tag')); ?></span>
					<span class="fundus-clearbox">
						<input id="fundus-tag" type="text" spellcheck="false">
						<button type="button" class="fundus-iconbtn fundus-clearbtn" data-for="fundus-tag" hidden
							title="<?php p($l->t('All tags')); ?>" aria-label="<?php p($l->t('All tags')); ?>">×</button>
					</span>
				</label>
				<label><span><?php p($l->t('From')); ?></span>
					<span class="fundus-clearbox">
						<input id="fundus-from" type="date">
						<button type="button" class="fundus-iconbtn fundus-clearbtn" data-for="fundus-from" hidden
							title="<?php p($l->t('No start date')); ?>" aria-label="<?php p($l->t('No start date')); ?>">×</button>
					</span>
				</label>
				<label><span><?php p($l->t('To')); ?></span>
					<span class="fundus-clearbox">
						<input id="fundus-to" type="date">
						<button type="button" class="fundus-iconbtn fundus-clearbtn" data-for="fundus-to" hidden
							title="<?php p($l->t('No end date')); ?>" aria-label="<?php p($l->t('No end date')); ?>">×</button>
					</span>
				</label>
				<!-- the private area (1.2.7.86, Jo): a filter with a lock, once a password is set – a tap asks for it, × locks -->
				<div id="fundus-priv-field" class="fundus-field fundus-privfield" hidden>
					<span><?php p($l->t('Private')); ?></span>
					<span class="fundus-clearbox">
						<button id="fundus-priv-btn" type="button" class="fundus-typebtn fundus-privbtn"><svg class="fx-lock-shut" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><svg class="fx-lock-open" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.8"/></svg><span id="fundus-priv-label"><?php p($l->t('locked')); ?></span></button>
						<button id="fundus-priv-x" type="button" class="fundus-iconbtn fundus-clearbtn" hidden
							title="<?php p($l->t('Lock the private area')); ?>" aria-label="<?php p($l->t('Lock the private area')); ?>">×</button>
					</span>
				</div>
				<label><span><?php p($l->t('Sort')); ?></span>
					<select id="fundus-sort">
						<option value="score"><?php p($l->t('Best match')); ?></option>
						<option value="date" selected><?php p($l->t('Newest first')); ?></option>
						<option value="date_asc"><?php p($l->t('Oldest first')); ?></option>
						<option value="name"><?php p($l->t('Name A–Z')); ?></option>
						<option value="name_desc"><?php p($l->t('Name Z–A')); ?></option>
						<option value="ocr" hidden disabled><?php p($l->t('Recently recognised')); ?></option>
					</select>
				</label>
				<button id="fundus-reset" type="button" class="fundus-btn"><?php p($l->t('Reset')); ?></button>
				<button id="fundus-save-default" type="button" class="fundus-btn" title="<?php p($l->t('“Reset” brings back these kinds, this folder and this order.')); ?>"><?php p($l->t('Save as default')); ?></button>
				<!-- saved filters (1.1.2.82): the same list as in the app -->
				<label><span><?php p($l->t('Saved filters')); ?></span>
					<select id="fundus-preset">
						<option value=""><?php p($l->t('Choose …')); ?></option>
					</select>
				</label>
				<button id="fundus-preset-save" type="button" class="fundus-btn" title="<?php p($l->t('Keeps this filter under a name of your own – shown at the top of the filter.')); ?>"><?php p($l->t('Save as …')); ?></button>
				<button id="fundus-preset-del" type="button" class="fundus-btn" hidden><?php p($l->t('Delete')); ?></button>
			</div>
		</header>
		<p id="fundus-space" class="fundus-space" role="alert" hidden></p>
		<p id="fundus-filing" class="fundus-space fundus-filing" hidden></p>
		<div id="fundus-offer" class="fundus-offer" hidden></div>
		<div id="fundus-progress" class="fundus-progress" hidden aria-live="polite">
			<div class="fundus-progress-text"><span id="fundus-progress-spin" class="fundus-spinner" hidden></span><span id="fundus-progress-text"></span></div>
			<div id="fundus-progress-single" class="fundus-bar"><span id="fundus-progress-bar"></span></div>
			<div id="fundus-progress-short" class="fundus-progress-short" hidden>
				<div class="fundus-progress-shortline"><span id="fundus-short-label"></span><span id="fundus-short-val"></span></div>
				<div class="fundus-bar"><span id="fundus-short-bar"></span></div>
			</div>
			<div id="fundus-progress-rows" class="fundus-progress-rows" hidden>
				<div id="fundus-prow-files" class="fundus-prow">
					<span class="fundus-prow-label"><?php p($l->t('Recording files')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-files"></span></span>
					<span id="fundus-num-files" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-content" class="fundus-prow">
					<span class="fundus-prow-label"><?php p($l->t('Indexing contents')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-content"></span></span>
					<span id="fundus-num-content" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-words" class="fundus-prow" hidden>
					<span id="fundus-prow-words-label" class="fundus-prow-label"><?php p($l->t('Making word lists')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-words"></span></span>
					<span id="fundus-num-words" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-mail" class="fundus-prow" hidden>
					<span class="fundus-prow-label" id="fundus-prow-mail-label"><?php p($l->t('E-mail')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-mail"></span></span>
					<span id="fundus-num-mail" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-ocr" class="fundus-prow" hidden>
					<span class="fundus-prow-label"><?php p($l->t('Text recognition')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-ocr"></span></span>
					<span id="fundus-num-ocr" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-stills" class="fundus-prow" hidden>
					<span class="fundus-prow-label"><?php p($l->t('Video previews')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-stills"></span></span>
					<span id="fundus-num-stills" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-previews" class="fundus-prow" hidden>
					<span class="fundus-prow-label" id="fundus-prow-previews-label"><?php p($l->t('Checking previews')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-previews"></span></span>
					<span id="fundus-num-previews" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-filing" class="fundus-prow" hidden>
					<span class="fundus-prow-label"><?php p($l->t('Working out the filing')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-filing"></span></span>
					<span id="fundus-num-filing" class="fundus-prow-num"></span>
				</div>
				<div id="fundus-prow-covers" class="fundus-prow" hidden>
					<span class="fundus-prow-label"><?php p($l->t('Album cover search')); ?></span>
					<span class="fundus-bar"><span id="fundus-bar-covers"></span></span>
					<span id="fundus-num-covers" class="fundus-prow-num"></span>
				</div>
			</div>
			<div id="fundus-progress-sub" class="fundus-progress-sub"></div>
			<div id="fundus-progress-eta" class="fundus-progress-sub"></div>
			<div id="fundus-progress-scope" class="fundus-progress-scope"><?php p($l->t('Fundus first records all names, so you find files by their name right away, and then indexes the contents, newest first.')); ?></div>
		</div>
		<div id="fundus-albumbar" class="fundus-albumbar" hidden>
			<button id="fundus-album-back" type="button" class="fundus-btn"><?php p($l->t('Albums')); ?></button>
			<span id="fundus-album-name" class="fundus-album-name"></span>
		</div>
		<div id="fundus-count" class="fundus-count" aria-live="polite"></div>
		<div id="fundus-ablage" class="fx-abl" hidden></div>
		<ul id="fundus-results" class="fundus-results"></ul>
		<div class="fundus-more-row"><button id="fundus-more" type="button" class="fundus-btn" hidden><?php p($l->t('Show more')); ?></button></div>
		<footer class="fundus-foot">
			<span id="fundus-status"></span>
			<span class="fundus-credit"><?php p($l->t('Fundus and MiniMark were created with the help of Anthropic Claude Opus 5.5')); ?> · <span id="fundus-vers"></span><button id="fundus-lic-open" type="button" class="fundus-linkbtn"><?php p($l->t('Licence information')); ?></button></span>
		</footer>
		<dialog id="fundus-lic" class="fundus-modal fundus-licmodal" aria-labelledby="fundus-lic-title">
			<div class="fm-head">
				<span id="fundus-lic-title"><?php p($l->t('Licence information')); ?></span>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div class="fm-body">
				<p class="fundus-lic-intro"><?php p($l->t('Fundus and MiniMark use these packages – the name leads to the project, beside it its licence:')); ?></p>
				<?php include __DIR__ . '/credits.php'; ?>
			</div>
		</dialog>
		<dialog id="fundus-excl" class="fundus-modal" aria-labelledby="fundus-excl-title">
			<div class="fm-head">
				<span id="fundus-excl-title"><?php p($l->t('Do not read these files')); ?></span>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div class="fm-body">
				<p><?php p($l->t('One pattern per line. * stands for any characters, ? for one character, # starts a comment. A pattern applies to file names and to folder names (the whole folder is skipped); with / it means a path part, e.g. Archive/Old. Upper and lower case do not matter.')); ?></p>
				<textarea id="fundus-excl-text" rows="14" spellcheck="false"></textarea>
				<div class="fm-msg" aria-live="polite"><span id="fundus-excl-spin" class="fundus-spinner" hidden></span><span id="fundus-excl-msg"></span></div>
			</div>
			<div class="fm-foot">
				<button type="button" id="fundus-excl-defaults" class="fundus-btn"><?php p($l->t('Restore defaults')); ?></button>
				<span class="fm-spacer"></span>
				<button type="button" class="fundus-btn" data-close><?php p($l->t('Cancel')); ?></button>
				<button type="button" id="fundus-excl-save" class="fundus-btn fm-primary"><?php p($l->t('Save')); ?></button>
			</div>
		</dialog>
		<!-- an Insta360 file in the 360° viewer's own page (1.2.7.77): a window like MiniMark's, its head with × -->
		<dialog id="fundus-360" class="fundus-modal fundus-mm fundus-360dlg" aria-labelledby="fundus-360-title">
			<div class="fm-head">
				<span class="fm-titles"><span id="fundus-360-title" class="fm-title"></span></span>
				<span class="fm-headbtns">
					<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>" title="<?php p($l->t('Close')); ?>">×</button>
				</span>
			</div>
			<div class="fm-frame"></div>
		</dialog>
		<dialog id="fundus-mm" class="fundus-modal fundus-mm" aria-labelledby="fundus-mm-title">
			<div class="fm-head">
				<span class="fm-titles"><span id="fundus-mm-title" class="fm-title"></span><span id="fundus-mm-sub" class="fm-sub" hidden></span></span>
				<span class="fm-headbtns">
					<button type="button" id="fundus-mm-find" class="fm-close fm-tab" hidden aria-pressed="false"
						title="<?php p($l->t('Find in the text')); ?>" aria-label="<?php p($l->t('Find in the text')); ?>">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>
					</button>
					<button type="button" id="fundus-mm-pin" class="fm-close fm-tab" hidden aria-pressed="false"
						title="<?php p($l->t('Add to favorites')); ?>" aria-label="<?php p($l->t('Add to favorites')); ?>">
						<!-- the star: js/collect.js FundusFav -->
					</button>
					<button type="button" id="fundus-mm-props" class="fm-close fm-tab" hidden
						title="<?php p($l->t('Properties')); ?>" aria-label="<?php p($l->t('Properties')); ?>">
						<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5V4.8C3 3.8 3.8 3 4.8 3h6.7l9.2 9.2a1.6 1.6 0 0 1 0 2.3l-6.2 6.2a1.6 1.6 0 0 1-2.3 0L3 11.5z"/><circle cx="7.8" cy="7.8" r="1.4"/></svg>
					</button>
					<button type="button" id="fundus-mm-edit" class="fm-close fm-tab" hidden
						title="<?php p($l->t('Edit')); ?>" aria-label="<?php p($l->t('Edit')); ?>">
						<svg class="fa-ed-pen" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>
						<svg class="fa-ed-done" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
					</button>
					<button type="button" id="fundus-mm-share" class="fm-close fm-tab" aria-haspopup="menu"
						title="<?php p($l->t('Share')); ?>" aria-label="<?php p($l->t('Share')); ?>">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>
					</button>
					<button type="button" id="fundus-mm-close" class="fm-close" aria-label="<?php p($l->t('Close')); ?>" title="<?php p($l->t('Close')); ?>">×</button>
				</span>
			</div>
			<div id="fundus-mm-props-panel" class="fx-props" hidden></div>
			<div id="fundus-mm-gone" class="fm-gone" role="alert" hidden></div>
			<div id="fundus-mm-frame" class="fm-frame"></div>
		</dialog>
		<dialog id="fundus-exif" class="fundus-modal fundus-exif-dlg" aria-labelledby="fundus-exif-title">
			<div class="fm-head">
				<span id="fundus-exif-title"><?php p($l->t('Photo details')); ?></span>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div id="fundus-exif-body" class="fm-body fx-exif"></div>
		</dialog>
		<dialog id="fundus-mail" class="fundus-modal fundus-mail-dlg" aria-labelledby="fundus-mail-title">
			<div class="fm-head">
				<span id="fundus-mail-title"><?php p($l->t('E-mail')); ?></span>
				<button type="button" id="fundus-mail-share" class="fm-share" aria-haspopup="menu" aria-expanded="false" title="<?php p($l->t('Share')); ?>" aria-label="<?php p($l->t('Share')); ?>"></button>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div id="fundus-mail-body" class="fm-body"></div>
		</dialog>
		<!-- the help as a document in a window like MiniMark's (1.2.7.114): find and share, nothing to edit -->
		<dialog id="fundus-help" class="fundus-modal fundus-mm fundus-helpdlg" aria-labelledby="fundus-help-title">
			<div class="fm-head">
				<span class="fm-titles"><span id="fundus-help-title" class="fm-title">Fundus – <?php p($l->t('Help')); ?></span></span>
				<span class="fm-headbtns">
					<button type="button" id="fundus-help-find" class="fm-close fm-tab" aria-pressed="false"
						title="<?php p($l->t('Find in the text')); ?>" aria-label="<?php p($l->t('Find in the text')); ?>">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>
					</button>
					<button type="button" id="fundus-help-share" class="fm-close fm-tab" aria-haspopup="menu" aria-expanded="false"
						title="<?php p($l->t('Share')); ?>" aria-label="<?php p($l->t('Share')); ?>">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>
					</button>
					<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>" title="<?php p($l->t('Close')); ?>">×</button>
				</span>
			</div>
			<div id="fundus-helpfind" class="fundus-findbar" hidden>
				<div class="fundus-findfield">
					<input id="fundus-helpfind-q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"
						placeholder="<?php p($l->t('Find in the text')); ?>" aria-label="<?php p($l->t('Find in the text')); ?>">
					<span id="fundus-helpfind-n" aria-live="polite"></span>
				</div>
				<button type="button" id="fundus-helpfind-prev" class="fundus-findbtn" aria-label="<?php p($l->t('Previous match')); ?>" title="<?php p($l->t('Previous match')); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg></button>
				<button type="button" id="fundus-helpfind-next" class="fundus-findbtn" aria-label="<?php p($l->t('Next match')); ?>" title="<?php p($l->t('Next match')); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
				<button type="button" id="fundus-helpfind-x" class="fundus-findbtn" aria-label="<?php p($l->t('Close')); ?>" title="<?php p($l->t('Close')); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
			</div>
			<div class="fm-frame fundus-helpframe"><div id="fundus-help-body" class="fm-body" tabindex="-1"></div></div>
		</dialog>
		<dialog id="fundus-bm" class="fundus-modal" aria-labelledby="fundus-bm-title">
			<div class="fm-head">
				<span id="fundus-bm-title"><?php p($l->t('Manage “Fundus+”')); ?></span>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div class="fm-body">
				<h3 class="fundus-bmsec"><?php p($l->t('Bookmark')); ?></h3>
				<p><?php p($l->t('For Safari and other browsers on the Mac or PC. It takes the page as you see it – also articles behind a paywall you are signed in to; marked text comes along as a quote. Drag the button onto the bookmarks bar, then click it on any page.')); ?></p>
				<p><a class="fundus-bmlink" href="<?php p($_['bookmarklet']); ?>" title="<?php p($l->t('Drag me onto the bookmarks bar')); ?>">Fundus+</a></p>
				<h3 class="fundus-bmsec"><?php p($l->t('iOS shortcut')); ?></h3>
				<p><?php p($l->t('For Safari on iPhone and iPad, in the share menu. It takes the page as you see it. Delete an older “Fundus+” in the Shortcuts app first, then load it on the iPhone or iPad and add it; then switch on once: Settings → Apps → Shortcuts → Advanced → “Allow Running Scripts”.')); ?></p>
				<?php if (($_['shortcut'] ?? '') !== '') { ?><p><a class="fundus-bmlink fundus-shortcutlink" href="<?php p($_['shortcut']); ?>" download="Fundus+.shortcut"><?php p($l->t('Load the iOS shortcut')); ?></a></p><?php } ?>
				<?php if (($_['shortcut'] ?? '') !== '') { ?><div class="fx-srv" id="fundus-srvaddr">
					<p><?php p($l->t('When adding it, the shortcut asks for the address of your Nextcloud – copy it here:')); ?></p>
					<div class="fx-srv-row"><input class="fx-srv-addr" type="text" readonly value="<?php p($_['serverUrl'] ?? ''); ?>" aria-label="<?php p($l->t('Address of your Nextcloud')); ?>"><button type="button" class="fx-srv-copy" title="<?php p($l->t('Copy')); ?>" aria-label="<?php p($l->t('Copy')); ?>"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg></button></div>
				</div><?php } ?>
				<h3 class="fundus-bmsec"><?php p($l->t('Android share menu')); ?></h3>
				<p><?php p($l->t('For every app on Android, the gallery too. Install the Fundus app from Chrome on the home screen (Chrome menu → “Install app” or “Add to home screen”); then “Fundus” is in the share menu – shared photos open “Collect → Photos”. Your server loads a shared page – of articles behind a paywall only the teaser. For the whole article: select all in it and copy, share it to Fundus and paste it under “Paste content”.')); ?></p>
			</div>
		</dialog>
		<dialog id="fundus-collect" class="fundus-modal fundus-collect" aria-labelledby="fundus-collect-title">
			<div class="fm-head">
				<span class="fm-titles"><span id="fundus-collect-title"><?php p($l->t('Collect')); ?></span><span id="fundus-collect-who" class="fm-who"></span></span>
				<button type="button" id="fundus-collect-x" class="fm-close" aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div id="fundus-collect-body" class="fm-body"></div>
			<div class="fm-foot">
				<span class="fm-spacer"></span>
				<button type="button" id="fundus-collect-cancel" class="fundus-btn"><?php p($l->t('Cancel')); ?></button>
				<button type="button" id="fundus-collect-save" class="fundus-btn fm-primary"><?php p($l->t('Collect')); ?></button>
			</div>
		</dialog>
		<dialog id="fundus-mm-ask" class="fundus-modal" aria-labelledby="fundus-mm-ask-title">
			<div class="fm-head">
				<span id="fundus-mm-ask-title"><?php p($l->t('Unsaved changes')); ?></span>
				<button type="button" class="fm-close" data-close aria-label="<?php p($l->t('Close')); ?>">×</button>
			</div>
			<div class="fm-body">
				<p id="fundus-mm-ask-text"><?php p($l->t('MiniMark has changes that are not saved yet. If you close it now, they are lost.')); ?></p>
			</div>
			<div class="fm-foot">
				<span class="fm-spacer"></span>
				<button type="button" id="fundus-mm-discard" class="fundus-btn"><?php p($l->t('Close without saving')); ?></button>
				<button type="button" id="fundus-mm-keep" class="fundus-btn fm-primary" data-close><?php p($l->t('Keep editing')); ?></button>
			</div>
		</dialog>
	</div>
	<div id="fundus-toast" class="fundus-toast" role="status" hidden></div>
</div>
