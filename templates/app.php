<?php
/**
 * Fundus as its own app (PWA): a complete page without Nextcloud's interface.
 * All dynamic parts are built by js/app.js from the data attributes on <body>.
 *
 * @var array $_
 */
$t = $_['l10n'];
$tx = static fn (string $k): string => $t[$k] ?? $k;
?>
<!doctype html>
<html lang="<?php p($_['lang'] ?? 'de'); ?>"<?php if (($_['look'] ?? '') !== '') { /* the window of Fundus+ only (LookChoice) */ ?> data-look="<?php p($_['look']); ?>"<?php } ?>>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, viewport-fit=cover">
<title>Fundus</title>
<meta name="theme-color" content="#242424" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0c0c0b" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Fundus">
<link rel="manifest" href="<?php p($_['manifest']); ?>">
<link rel="apple-touch-icon" sizes="180x180" href="<?php p($_['web'] . '/img/pwa/icon-180.png?v=' . $_['iconVersion']); ?>">
<?php // iOS start images (home screen app): shown while the page loads – dark with the logo, like the start screen below ?>
<?php /* No start images (iPhone and iPad alike): a fixed picture fits only one window size – across, in Split View
   or with Stage Manager iOS stretched it (distorted icon). Without one iOS shows the dark background at once
   and then the page's own start screen below (logo, always in shape, any size). */ ?>
<link rel="icon" type="image/png" sizes="192x192" href="<?php p($_['web'] . '/img/pwa/icon-192.png?v=' . $_['iconVersion']); ?>">
<style>
/* Start screen: inline, so it shows as soon as the page arrives – before styles and script are
   loaded. app.js removes it once the first results are there. Should the script never start,
   it fades out by itself after 15 s and the hint below the search becomes visible. */
html { background: #242424; }
#fa-boot { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; align-items: center;
	justify-content: center; gap: 22px; background: #242424; color: #b5b5af;
	font: 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
	animation: fa-boot-out .4s 15s forwards; }
#fa-boot.fa-boot-gone { opacity: 0; visibility: hidden; transition: opacity .25s, visibility 0s .25s; }
#fa-boot svg.fa-boot-logo { width: 72px; height: 72px; }
.fa-boot-spin { width: 28px; height: 28px; border: 3px solid rgba(255, 255, 255, .18); border-top-color: #D78D37;
	border-radius: 50%; animation: fa-boot-turn .8s linear infinite; }
@keyframes fa-boot-turn { to { transform: rotate(360deg); } }
@keyframes fa-boot-out { to { opacity: 0; visibility: hidden; } }
</style>
<?php /* Safari on a Mac shows the app in a frame: first of all, nothing else is to load out here (src/js/frame) */ ?>
<script src="<?php p($_['web'] . '/js/frame.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<link rel="stylesheet" href="<?php p($_['web'] . '/css/binders.css?v=' . $_['version']); ?>">
<link rel="stylesheet" href="<?php p($_['web'] . '/css/app.css?v=' . $_['version']); ?>">
<?php if (($_['colors'] ?? '') !== '') { /* this Nextcloud's accent colour for the design "Nextcloud" (lib/Service/ServerColors.php) */ ?>
<style><?php print_unescaped($_['colors']); ?></style>
<?php } ?>
<?php /* light or dark, and the design: here, before anything of the page is there – further down (until 1.3.3.19) the start
   screen could show for a moment in the colours of "Fundus" */ ?>
<script src="<?php p($_['web'] . '/js/theme.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/history.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/collect.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/share.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/props.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/ask.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/binders.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/swipe.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/tooltip.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/scrolllock.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script defer src="<?php p($_['web'] . '/js/app.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
</head>
<body<?php if ($_['uid'] === '') { ?> class="fa-signin"<?php } ?>
	data-uid="<?php p($_['uid']); ?>"
	data-insta360="<?php p(!empty($_['insta360']) ? '1' : '0'); ?>"
	data-insta360-embed="<?php p($_['insta360embed'] ?? ''); ?>"
	data-mail-pics="<?php p($_['mailPics'] ?? '0'); ?>"
	data-photo-rule="<?php p(\OCA\Fundus\Service\CollectService::EMBED_W . ',' . \OCA\Fundus\Service\CollectService::EMBED_H . ',' . \OCA\Fundus\Service\CollectService::EMBED_Q . ',' . \OCA\Fundus\Service\CollectService::roomFor(true)); ?>"
	data-login-name="<?php p($_['loginName'] ?? ''); ?>"
	data-name="<?php p($_['displayName']); ?>"
	data-version="<?php p($_['version']); ?>"
	data-api="<?php p($_['api']); ?>"
	data-root="<?php p($_['root']); ?>"
	data-desktop="<?php p($_['desktop']); ?>"
	data-login="<?php p($_['login']); ?>"
	data-relogin="<?php p($_['relogin'] ?? ''); ?>"
	data-bmver="<?php p($_['bmVersion'] ?? ''); ?>"
	data-shortcut="<?php p($_['shortcut'] ?? ''); ?>"
	data-minimark="<?php p($_['minimark']); ?>"
	data-dav="<?php p($_['dav']); ?>"
	data-web="<?php p($_['web']); ?>"
	data-sw="<?php p($_['sw']); ?>"
	data-status="<?php p($_['initialStatus']); ?>"
	data-lang="<?php p($_['lang'] ?? 'de'); ?>"
	data-lang-choice="<?php p($_['langChoice'] ?? 'auto'); ?>"
	data-filing="<?php p(($_['filing'] ?? true) ? '1' : '0'); ?>"
	data-filter-default="<?php p($_['filterDefault'] ?? 'null'); ?>" data-filter-presets="<?php p($_['filterPresets'] ?? '[]'); ?>"
	data-geocode="<?php p(!empty($_['geocode']) ? '1' : '0'); ?>"
	data-covers="<?php p(!empty($_['covers']) ? '1' : '0'); ?>"
	data-net-geocode="<?php p(!empty($_['netGeocode']) ? '1' : '0'); ?>"
	data-net-covers="<?php p(!empty($_['netCovers']) ? '1' : '0'); ?>"
	data-l10n="<?php p(json_encode($t, JSON_UNESCAPED_UNICODE)); ?>">

<svg width="0" height="0" style="position:absolute" aria-hidden="true">
	<linearGradient id="fa-logo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D78D37"/><stop offset="1" stop-color="#A85F24"/></linearGradient>
	<symbol id="fa-logo" viewBox="0 0 20 20"><rect width="20" height="20" rx="4.5" fill="url(#fa-logo-g)"/><g transform="translate(3 3) scale(0.7)" fill="#F8EFE2"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h4l1.5 2h7.5A1.5 1.5 0 0 1 18 6.5V9h-1.6V6.6H8.3L6.8 4.6H3.6v10.8h5.2V17H3.5A1.5 1.5 0 0 1 2 15.5z"/><path d="M13.5 9a4 4 0 0 1 3.27 6.3l2.46 2.46-1.13 1.13-2.46-2.46A4 4 0 1 1 13.5 9zm0 1.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z"/></g></symbol>
</svg>

<div id="fa-boot" role="status" aria-live="polite">
	<svg class="fa-boot-logo" aria-hidden="true"><use href="#fa-logo"/></svg>
	<div class="fa-boot-spin"></div>
	<div id="fa-boot-text"><?php p($tx('Loading …')); ?></div>
</div>
<?php /* The start screen on the whole screen at once, written into the page (1.0.4.65): as a file
   (boot.js, below) iOS could already show the page before it had run – the logo still jumped once.
   The file follows anyway: it keeps the place on turning and stands in should this be blocked. */ ?>
<script<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>>(function(){var b=document.getElementById('fa-boot'),s=window.screen;if(!b||!s)return;var w=innerWidth,h=innerHeight,L=Math.max(s.width,s.height),S=Math.min(s.width,s.height),x=w>h,sw=x?L:S,sh=x?S:L;if(Math.abs(w-sw)<=2&&sh>=h&&sh-h<120){b.style.bottom='auto';b.style.height=sh+'px';}})();</script>
<script src="<?php p($_['web'] . '/js/zoom.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>
<script src="<?php p($_['web'] . '/js/boot.js?v=' . $_['version']); ?>"<?php if ($_['nonce'] !== '') { ?> nonce="<?php p($_['nonce']); ?>"<?php } ?>></script>

<!-- Sign-in screen -->
<section id="fa-login" class="fa-login"<?php if ($_['uid'] !== '') { ?> hidden<?php } ?>>
	<div class="fa-login-top">
		<svg class="fa-login-logo" aria-hidden="true"><use href="#fa-logo"/></svg>
		<h1>Fundus</h1>
		<p><?php p($tx('Search your files in Nextcloud and collect finds.')); ?></p>
		<p id="fa-login-expired" class="fa-login-expired" hidden><?php p($tx('Your sign-in has expired.')); ?></p>
	</div>
	<div class="fa-login-bottom">
		<a id="fa-login-btn" class="fa-primary" href="<?php p($_['login']); ?>">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5"/><path d="M15 12H4"/></svg>
			<?php p($tx('Sign in with Nextcloud')); ?>
		</a>
		<p class="fa-login-note"><?php p($tx('Once, with password and confirmation code. Fundus then stays signed in.')); ?></p>
		<p class="fa-login-host"><?php p($_['host']); ?></p>
	</div>
</section>

<!-- Search -->
<main id="fa-main" class="fa-main"<?php if ($_['uid'] === '') { ?> hidden<?php } ?>>
	<header class="fa-head">
		<div class="fa-search-row">
			<button id="fa-back" type="button" class="fa-backbtn" aria-label="<?php p($tx('Back')); ?>" hidden>
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
			</button>
			<button id="fa-account" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Settings')); ?>" title="<?php p($tx('Settings')); ?>">
				<!-- a gear (1.1.3.3, Jo): the sheet is Fundus' settings -->
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.3c.4-1.7 3-1.7 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.4 1.8 3 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.4 1.8-3 1.8-3.4 0a1.7 1.7 0 0 0-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1.1-2.6c-1.7-.4-1.7-3 0-3.4a1.7 1.7 0 0 0 1.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 0 0 2.5-1.1z"/><circle cx="12" cy="12" r="3"/></svg>
			</button>
			<label class="fa-search">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6f6f6a" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
				<input id="fa-q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"
					placeholder="<?php p($tx('Search in Fundus …')); ?>" aria-label="<?php p($tx('Search')); ?>">
				<button id="fa-q-clear" type="button" class="fa-clear fa-qclear" aria-label="<?php p($tx('Clear search')); ?>" hidden>×</button>
			</label>
			<button id="fa-filter-btn" type="button" class="fa-filterbtn" aria-label="<?php p($tx('Filter')); ?>" title="<?php p($tx('Filter – long press: back to the default')); ?>">
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>
				<span id="fa-filter-count" class="fa-badge" hidden></span>
			</button>
		</div>
	</header>

	<div class="fa-body">
		<p id="fa-nojs" class="fa-empty"><?php p($tx('The app file (js/app.js) was not loaded. Please open the app again; if this message stays, the server blocks the script.')); ?></p>
		<?php /* 1.3.6.23 (Jo): what the server is doing and the hints stand at the top, the line above the list always right above it */ ?>
		<p id="fa-space" class="fa-space" role="alert" hidden></p>
		<div id="fa-offer" class="fundus-offer" hidden></div>
		<button id="fa-progress" type="button" class="fa-progress" aria-expanded="false" aria-controls="fa-progress-more" hidden>
			<span class="fa-progress-short">
				<span class="fa-progress-line"><span id="fa-progress-label"></span><span id="fa-progress-val"></span></span>
				<span class="fa-bar"><span id="fa-progress-bar"></span></span>
			</span>
			<span id="fa-progress-more" class="fa-progress-more" hidden>
				<span id="fa-pf-row" class="fa-prow">
					<span class="fa-progress-line"><span><?php p($tx('Recording files')); ?></span><span id="fa-pf-num"></span></span>
					<span class="fa-bar"><span id="fa-pf-bar"></span></span>
				</span>
				<span id="fa-pc-row" class="fa-prow">
					<span class="fa-progress-line"><span><?php p($tx('Indexing contents')); ?></span><span id="fa-pc-num"></span></span>
					<span class="fa-bar"><span id="fa-pc-bar"></span></span>
				</span>
				<span id="fa-pw-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span id="fa-pw-label"><?php p($tx('Making word lists')); ?></span><span id="fa-pw-num"></span></span>
					<span class="fa-bar"><span id="fa-pw-bar"></span></span>
				</span>
				<span id="fa-pb-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span><?php p($tx('Working out the filing')); ?></span><span id="fa-pb-num"></span></span>
					<span class="fa-bar"><span id="fa-pb-bar"></span></span>
				</span>
				<span id="fa-pv-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span><?php p($tx('Album cover search')); ?></span><span id="fa-pv-num"></span></span>
					<span class="fa-bar"><span id="fa-pv-bar"></span></span>
				</span>
				<span id="fa-po-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span><?php p($tx('Text recognition')); ?></span><span id="fa-po-num"></span></span>
					<span class="fa-bar"><span id="fa-po-bar"></span></span>
				</span>
				<span id="fa-ps-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span><?php p($tx('Video previews')); ?></span><span id="fa-ps-num"></span></span>
					<span class="fa-bar"><span id="fa-ps-bar"></span></span>
				</span>
				<span id="fa-pr-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span id="fa-pr-label"><?php p($tx('Checking previews')); ?></span><span id="fa-pr-num"></span></span>
					<span class="fa-bar"><span id="fa-pr-bar"></span></span>
				</span>
				<span id="fa-pm-row" class="fa-prow" hidden>
					<span class="fa-progress-line"><span id="fa-pm-label"><?php p($tx('E-mail')); ?></span><span id="fa-pm-num"></span></span>
					<span class="fa-bar"><span id="fa-pm-bar"></span></span>
				</span>
				<span id="fa-p-eta" class="fa-progress-note"></span>
				<span id="fa-p-scope" class="fa-progress-note"><?php p($tx('Fundus first records all names, so you find files by their name right away, and then indexes the contents, newest first.')); ?></span>
			</span>
		</button>
		<div id="fa-chips" class="fa-chips"></div>
		<div id="fa-ablage" class="fx-abl" hidden></div>
		<ul id="fa-results" class="fa-results"></ul>
		<div class="fa-more-row"><button id="fa-more" type="button" class="fa-secondary" hidden><?php p($tx('Show more')); ?></button></div>
	</div>

	<!-- back to the top of a long list (1.1.8.4, Jo): the viewer's button, for the list -->
	<button id="fa-listtop" type="button" class="fa-totop fa-listtop" hidden aria-label="<?php p($tx('Back to the top')); ?>" title="<?php p($tx('Back to the top')); ?>"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14M12 20V9M7 13l5-5 5 5"/></svg></button>
	<button id="fa-listdown" type="button" class="fa-totop fa-listtop fa-listdown" hidden aria-label="<?php p($tx('One page down')); ?>" title="<?php p($tx('One page down')); ?>"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>
	<button id="fa-add" type="button" class="fa-fab" aria-label="<?php p($tx('Collect')); ?>">
		<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
	</button>
	<!-- what can be done with the chosen cards (1.3.5.13) -->
	<div id="fa-pickbar" class="fa-pickbar" role="toolbar" aria-label="<?php p($tx('Selection')); ?>" hidden></div>
</main>

<!-- Filter sheet -->
<div id="fa-filter" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop"></div>
	<section class="fa-sheet" role="dialog" aria-modal="true" aria-labelledby="fa-filter-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<h2 id="fa-filter-title"><?php p($tx('Filter')); ?></h2>
			<button type="button" class="fa-iconbtn fa-dark" data-close aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div class="fa-sheet-body">
			<!-- saved filters (1.1.2.82, Jo: choice A): a tap sets the whole combination; its × deletes (asks first) -->
			<div id="fa-presets-box" hidden>
				<h3><?php p($tx('Saved filters')); ?></h3>
				<div id="fa-presets" class="fa-kinds fa-presets"></div>
			</div>
			<h3><?php p($tx('Type')); ?> <span class="fa-h3-hint"><?php p($tx('Several possible')); ?></span></h3>
			<div id="fa-kinds" class="fa-kinds"></div>
			<!-- 1.1.2.39 (Jo): at the end of the type buttons, right at the edge, in a colour of its own (js moves it into #fa-kinds) -->
			<button id="fa-filter-reset" type="button" class="fa-kind fa-kind-reset"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h12v2.17a2 2 0 0 1-.59 1.42L15 12v3"/><path d="M9 12v8l6-2"/><path d="M4 4l5.5 6"/><path d="M3 3l18 18"/></svg><span><?php p($tx('Reset')); ?></span></button>
			<!-- "From – to …" under "Period" among the kinds (1.1.8.22, Jo): the dates only when chosen -->
			<div id="fa-dates" class="fa-dates" hidden>
				<label><?php p($tx('From')); ?><input id="fa-from" type="date"></label>
				<label><?php p($tx('To')); ?><input id="fa-to" type="date"></label>
			</div>
			<h3><?php p($tx('Folder')); ?></h3>
			<label class="fa-field">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6f6f6a" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
				<input id="fa-folder" type="text" autocapitalize="off" spellcheck="false" placeholder="<?php p($tx('All folders')); ?>" aria-label="<?php p($tx('Folder')); ?>">
				<button id="fa-folder-clear" type="button" class="fa-clear" aria-label="<?php p($tx('All folders')); ?>" hidden>×</button>
				<button id="fa-folder-pick" type="button" class="fa-clear fa-pickbtn" aria-label="<?php p($tx('Choose folder …')); ?>" title="<?php p($tx('Choose folder …')); ?>">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>
				</button>
			</label>
			<h3><?php p($tx('Sort')); ?></h3>
			<div id="fa-sorts" class="fa-sorts"></div>
			<button id="fa-filter-save" type="button" class="fa-secondary fa-filter-save"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/></svg><span><?php p($tx('Save as default')); ?></span></button>
			<p class="fa-filter-save-hint"><?php p($tx('“Reset” brings back these kinds, this folder and this order.')); ?></p>
			<button id="fa-filter-saveas" type="button" class="fa-secondary fa-filter-save"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4"/><path d="M12 12v6M9 15h6"/></svg><span><?php p($tx('Save as …')); ?></span></button>
			<p class="fa-filter-save-hint"><?php p($tx('Keeps this filter under a name of your own – shown at the top of the filter.')); ?></p>
		</div>
		<div class="fa-sheet-foot">
			<button id="fa-filter-done" type="button" class="fa-primary"></button>
		</div>
	</section>
</div>
<div id="fa-folders" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop" data-close></div>
	<section class="fa-sheet" role="dialog" aria-modal="true" aria-labelledby="fa-folders-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<h2 id="fa-folders-title"><?php p($tx('Choose a folder')); ?></h2>
			<button type="button" class="fa-textbtn" data-close><?php p($tx('Cancel')); ?></button>
		</div>
		<nav id="fa-folders-path" class="fa-crumbs" aria-label="<?php p($tx('Folder')); ?>"></nav>
		<p class="fa-folders-hint"><?php p($tx('Tap opens the folder')); ?></p>
		<div id="fa-folders-list" class="fa-sheet-body fa-folders-list"></div>
		<div class="fa-sheet-foot">
			<button id="fa-folders-take" type="button" class="fa-primary"></button>
		</div>
	</section>
</div>

<!-- Account sheet -->
<div id="fa-acct" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop" data-close></div>
	<section class="fa-sheet fa-sheet-small" role="dialog" aria-modal="true" aria-labelledby="fa-acct-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<div class="fa-acct-headline"><svg class="fa-acct-logo" aria-hidden="true"><use href="#fa-logo"/></svg><div class="fa-acct-titles"><h2 id="fa-acct-title"><?php p($tx('Settings')); ?></h2><p id="fa-acct-who" class="fa-acct-who"></p></div></div>
			<button type="button" class="fa-iconbtn fa-dark" data-close aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div class="fa-sheet-body fa-acct-list">
			<a id="fa-desktop" class="fa-row" data-external href="<?php p($_['desktop']); ?>" target="_blank" rel="noopener"><?php p($tx('Open Fundus in Nextcloud')); ?></a>
			<a id="fa-settings" class="fa-row fa-row2" href="<?php p($_['settings']); ?>" target="_blank" rel="noopener"><span class="fa-row-main"><?php p($tx('Settings in Nextcloud')); ?></span><span class="fa-row-sub"><?php p($tx('Filing binders, place names, album covers (also those without a match), e-mail accounts, text recognition')); ?></span></a>
			<!-- icon buttons (1.1.2.35, Jo): Fundus+, help, sign out side by side; the name shows as tooltip -->
			<div class="fa-acct-icons">
				<button id="fa-bm-open" type="button" class="fa-row fa-iconrow" title="<?php p($tx('Manage “Fundus+”')); ?>" aria-label="<?php p($tx('Manage “Fundus+”')); ?>"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3a1 1 0 0 0 1-1v-1a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a2 2 0 0 0 0-4h-1a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1"/></svg></button>
				<button id="fa-help-open" type="button" class="fa-row fa-iconrow" title="<?php p($tx('Help')); ?>" aria-label="<?php p($tx('Help')); ?>"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 17v.01"/><path d="M12 13.5a1.5 1.5 0 0 1 1-1.5a2.6 2.6 0 1 0-3-4"/></svg></button>
				<button id="fa-logout" type="button" class="fa-row fa-iconrow fa-danger" title="<?php p($tx('Sign out')); ?>" aria-label="<?php p($tx('Sign out')); ?>"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3"/><path d="M18 15l3-3"/></svg></button>
			</div>
			<div class="fa-langrow" role="radiogroup" aria-label="<?php p($tx('Language')); ?>">
				<span class="fa-langlabel"><?php p($tx('Language')); ?></span>
				<span class="fa-langseg">
					<button type="button" role="radio" data-lang="auto" title="<?php p($tx('Automatic: German only when Nextcloud and this device are set to German')); ?>" aria-label="<?php p($tx('Automatic')); ?>" class="fa-segico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M18 2.8v3.8h-3.8"/><path d="M9.2 15.5 12 8.5l2.8 7M10.1 13.3h3.8"/></svg></button>
					<button type="button" role="radio" data-lang="de" lang="de" title="<?php p($tx('Fundus always in German')); ?>" aria-label="Deutsch" class="fa-segico"><svg class="fa-flag" width="26" height="18" viewBox="0 0 5 3" aria-hidden="true"><rect width="5" height="1" fill="#000"/><rect y="1" width="5" height="1" fill="#dd0000"/><rect y="2" width="5" height="1" fill="#ffce00"/></svg></button>
					<button type="button" role="radio" data-lang="en" lang="en" title="<?php p($tx('Fundus always in English')); ?>" aria-label="English" class="fa-segico"><svg class="fa-flag" width="26" height="18" viewBox="0 0 60 36" aria-hidden="true"><rect width="60" height="36" fill="#012169"/><path d="M0 0l60 36M60 0L0 36" stroke="#fff" stroke-width="7"/><path d="M0 0l60 36M60 0L0 36" stroke="#C8102E" stroke-width="2.5"/><path d="M30 0v36M0 18h60" stroke="#fff" stroke-width="11"/><path d="M30 0v36M0 18h60" stroke="#C8102E" stroke-width="6.5"/></svg></button>
				</span>
			</div>
			<!-- NAMES (1.3.3.23, Jo): "Design" (Appearance) is light, dark or automatic; "Thema" (Theme) is Fundus, Nextcloud, Apple … In the
			     code the two still have their first names, the other way round (data-theme, data-design, fundus.app.theme,
			     fundus.app.design): what people have chosen is kept under them, so they stay. -->
			<!-- light or dark (1.1.3.2, Jo: choice A – symbols like the language row), kept on this device -->
			<div class="fa-langrow" role="radiogroup" aria-label="<?php p($tx('Appearance')); ?>">
				<span class="fa-langlabel"><?php p($tx('Appearance')); ?></span>
				<span class="fa-langseg">
					<button type="button" role="radio" data-theme="auto" title="<?php p($tx('Automatic: like this device')); ?>" aria-label="<?php p($tx('Automatic')); ?>" class="fa-segico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>
					<button type="button" role="radio" data-theme="light" title="<?php p($tx('Always light')); ?>" aria-label="<?php p($tx('Light')); ?>" class="fa-segico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg></button>
					<button type="button" role="radio" data-theme="dark" title="<?php p($tx('Always dark')); ?>" aria-label="<?php p($tx('Dark')); ?>" class="fa-segico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></button>
				</span>
			</div>
			<!-- the theme (1.3.3.20, Jo): kept on this device. Automatic: by the system (js/theme.js). In the page in Nextcloud it is fixed (js/embed.js) -->
			<label class="fa-langrow">
				<span class="fa-langlabel"><?php p($tx('Theme')); ?></span>
				<select id="fa-design" class="fx-pd-select fa-designsel" title="<?php p($tx('Colours and shapes – everything stays in its place')); ?>">
					<option value="auto"><?php p($tx('Automatic')); ?></option>
					<option value="fundus">Fundus</option>
					<option value="nextcloud">Nextcloud</option>
					<option value="apple">Apple</option>
					<option value="android">Android</option>
					<option value="windows">Windows</option>
				</select>
			</label>
			<!-- two columns (1.1.2.32, Jo): the list on the left or on the right – the hand that scrolls it does not cover the viewer -->
			<div class="fa-langrow fa-split-only" role="radiogroup" aria-label="<?php p($tx('List in two columns')); ?>">
				<span class="fa-langlabel"><?php p($tx('List position')); ?></span>
				<span class="fa-langseg">
					<button type="button" role="radio" data-side="left" class="fa-segico" title="<?php p($tx('Left')); ?>" aria-label="<?php p($tx('Left')); ?>"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16"/></svg></button>
					<button type="button" role="radio" data-side="right" class="fa-segico" title="<?php p($tx('Right')); ?>" aria-label="<?php p($tx('Right')); ?>"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M15 4v16"/></svg></button>
				</span>
			</div>
			<!-- zoom on iPhone and iPad (1.1.2.78, Jo): computers zoom with ⌘+ / ⌘− of the browser -->
			<div id="fa-zoomrow" class="fa-langrow" hidden>
				<span class="fa-langlabel"><?php p($tx('Zoom')); ?></span>
				<span class="fa-langseg">
					<button id="fa-zoom-out" type="button" class="fa-segico" title="<?php p($tx('Smaller')); ?>" aria-label="<?php p($tx('Smaller')); ?>"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg></button>
					<button id="fa-zoom-reset" type="button" class="fa-segico fa-zoomval" title="<?php p($tx('Back to 100 %')); ?>" aria-label="<?php p($tx('Back to 100 %')); ?>">100 %</button>
					<button id="fa-zoom-in" type="button" class="fa-segico" title="<?php p($tx('Larger')); ?>" aria-label="<?php p($tx('Larger')); ?>"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button>
				</span>
			</div>
			<div class="fa-about">
				<p class="fa-credit"><?php p($tx('Fundus and MiniMark were created with the help of Anthropic Claude Opus 5.5')); ?></p>
				<p class="fa-version">Fundus v<?php p($_['version']); ?><?php if (($_['mmVersion'] ?? '') !== '') { ?> · MiniMark v<?php p($_['mmVersion']); ?><?php } ?>
					· <button id="fa-lic-open" type="button" class="fa-linkbtn"><?php p($tx('Licence information')); ?></button></p>
			</div>
		</div>
	</section>
</div>

<!-- Licence information: the packages used, with links (1.1.1.20) -->
<div id="fa-lic" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop" data-close></div>
	<section class="fa-sheet fa-sheet-small" role="dialog" aria-modal="true" aria-labelledby="fa-lic-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<h2 id="fa-lic-title"><?php p($tx('Licence information')); ?></h2>
			<button type="button" class="fa-iconbtn fa-dark" data-close aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div class="fa-sheet-body">
			<p class="fa-lic-intro"><?php p($tx('Fundus and MiniMark use these packages – the name leads to the project, beside it its licence:')); ?></p>
			<?php include __DIR__ . '/credits.php'; ?>
		</div>
	</section>
</div>

<!-- Share: the file itself, a public link (read only, 2 days) or the internal link -->
<div id="fa-share" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop" data-close></div>
	<section class="fa-sheet fa-sheet-small" role="dialog" aria-modal="true" aria-labelledby="fa-share-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<h2 id="fa-share-title"><?php p($tx('Share')); ?></h2>
			<button type="button" class="fa-iconbtn fa-dark" data-close aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div id="fa-share-list" class="fa-sheet-body fa-acct-list"></div>
	</section>
</div>

<!-- Viewer: MiniMark for Markdown; images, video, audio, PDF, text -->
<div id="fa-viewer" class="fa-viewer" hidden>
	<div id="fa-viewer-gone" class="fa-viewer-gone" role="alert" hidden></div>
	<header class="fa-viewer-head">
		<button id="fa-viewer-back" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Back to the search')); ?>">
			<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
		</button>
		<div class="fa-viewer-titles"><span id="fa-viewer-title"></span><span class="fa-viewer-subrow"><span id="fa-viewer-count" hidden></span><span id="fa-viewer-sub"></span></span></div>
		<button id="fa-viewer-info" type="button" class="fa-iconbtn" aria-pressed="false" aria-label="<?php p($tx('Photo details')); ?>" title="<?php p($tx('Photo details')); ?>" hidden>
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/></svg>
		</button>
		<!-- a PDF with an OCR text layer (1.1.1.88): shows the recognised text over the scan; the date as tip -->
		<button id="fa-viewer-ocrbtn" type="button" class="fa-iconbtn fa-ocrbtn" aria-pressed="false" hidden><span>OCR</span></button>
		<button id="fa-viewer-find" type="button" class="fa-iconbtn" aria-pressed="false" aria-label="<?php p($tx('Find in the text')); ?>" title="<?php p($tx('Find in the text')); ?>" hidden>
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>
		</button>
		<button id="fa-viewer-pin" type="button" class="fa-iconbtn" aria-pressed="false" aria-label="<?php p($tx('Add to favorites')); ?>" title="<?php p($tx('Add to favorites')); ?>" hidden>
			<!-- the star: js/collect.js FundusFav -->
		</button>
		<button id="fa-viewer-props" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Properties')); ?>" title="<?php p($tx('Properties')); ?>" hidden>
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5V4.8C3 3.8 3.8 3 4.8 3h6.7l9.2 9.2a1.6 1.6 0 0 1 0 2.3l-6.2 6.2a1.6 1.6 0 0 1-2.3 0L3 11.5z"/><circle cx="7.8" cy="7.8" r="1.4"/></svg>
		</button>
		<button id="fa-viewer-edit" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Edit')); ?>" title="<?php p($tx('Edit')); ?>" hidden>
			<svg class="fa-ed-pen" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>
			<svg class="fa-ed-done" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
		</button>
		<!-- two columns (1.1.2.32): the list aside for a while, and back -->
		<button id="fa-viewer-full" type="button" class="fa-iconbtn fa-split-only" aria-pressed="false" aria-label="<?php p($tx('Hide the list')); ?>" title="<?php p($tx('Hide the list')); ?>">
			<svg class="fa-full-on" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>
			<svg class="fa-full-off" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>
		</button>
		<button id="fa-viewer-share" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Share')); ?>">
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>
		</button>
	</header>
	<!-- PDF: find field under the head (magnifier), styled like MiniMark's find bar -->
	<div id="fa-pfind" class="fa-pfind" hidden>
		<div class="fa-pfind-field">
			<input id="fa-find-q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"
				placeholder="<?php p($tx('Find in the PDF …')); ?>" aria-label="<?php p($tx('Find in the PDF …')); ?>">
			<span id="fa-pfind-count" aria-live="polite"></span>
			<button id="fa-pfind-clr" type="button" class="fa-pfind-clr" tabindex="-1" aria-label="<?php p($tx('Clear')); ?>" title="<?php p($tx('Clear')); ?>">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
			</button>
		</div>
		<button id="fa-pfind-prev" type="button" class="fa-pfind-btn" aria-label="<?php p($tx('Previous match')); ?>" title="<?php p($tx('Previous match')); ?>">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
		</button>
		<button id="fa-pfind-next" type="button" class="fa-pfind-btn" aria-label="<?php p($tx('Next match')); ?>" title="<?php p($tx('Next match')); ?>">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
		</button>
		<button id="fa-find-x" type="button" class="fa-pfind-btn" aria-label="<?php p($tx('Close')); ?>" title="<?php p($tx('Close')); ?>">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
		</button>
	</div>
	<div id="fa-viewer-frame" class="fa-viewer-frame"></div>
	<!-- paging arrows of a long document (1.1.2.90 back to the top; 1.2.4.13 one page up / down, held: to the start / end – js FundusPager) -->
	<button id="fa-totop" type="button" class="fa-totop" hidden aria-label="<?php p($tx('Back to the top')); ?>" title="<?php p($tx('Back to the top')); ?>"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14M12 20V9M7 13l5-5 5 5"/></svg></button>
	<button id="fa-viewdown" type="button" class="fa-totop fa-viewdown" hidden></button>
	<!-- (i): when and where a photo was taken, camera, exposure (1.1.0.17) -->
	<div id="fa-exif" class="fx-exif fa-exif" role="dialog" aria-label="<?php p($tx('Photo details')); ?>" hidden><div class="fx-exif-grip" aria-hidden="true"></div><div id="fa-exif-body"></div></div>
	<!-- PDF: the page in view (zooming is by pinch, double tap, Ctrl/Cmd + wheel – no buttons since 1.1.0.16) -->
	<div id="fa-pdf-zoom" class="fa-pdf-zoom" hidden>
		<span id="fa-pdf-pages"></span>
	</div>
	<div id="fa-find" class="fa-find" hidden>
		<button id="fa-find-prev" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Previous match')); ?>">
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>
		</button>
		<span id="fa-find-pos"></span>
		<button id="fa-find-next" type="button" class="fa-iconbtn" aria-label="<?php p($tx('Next match')); ?>">
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
		</button>
	</div>
</div>

<!-- Two columns (1.1.2.32, Jo – iPad across, a wide window): the right side while nothing is open,
     and the line between list and viewer, to be dragged -->
<div id="fa-split-empty" class="fa-split-empty" aria-hidden="true">
	<svg width="64" height="64" aria-hidden="true"><use href="#fa-logo"/></svg>
	<p><?php p($tx('Tap an entry in the list')); ?></p>
</div>
<div id="fa-split-bar" class="fa-split-bar" role="separator" aria-orientation="vertical" aria-label="<?php p($tx('Drag to change the width of the list')); ?>" title="<?php p($tx('Drag to change the width of the list – double-click: as at first')); ?>"><span></span></div>

<!-- Bookmarklet: how to set it up (the link itself comes from the server, for this server) -->
<div id="fa-bm" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop" data-close></div>
	<section class="fa-sheet fa-sheet-small" role="dialog" aria-modal="true" aria-labelledby="fa-bm-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<h2 id="fa-bm-title"><?php p($tx('Manage “Fundus+”')); ?></h2>
			<button type="button" class="fa-iconbtn fa-dark" data-close aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div class="fa-sheet-body fa-mappen-body">
			<h3 class="fa-bmsec"><?php p($tx('Bookmark')); ?></h3>
			<p><?php p($tx('For Safari and other browsers on the Mac or PC. It takes the page as you see it – also articles behind a paywall you are signed in to; marked text comes along as a quote. Drag the button onto the bookmarks bar, then click it on any page.')); ?></p>
			<p><a class="fa-bmlink" href="<?php p($_['bookmarklet']); ?>" title="<?php p($tx('Drag me onto the bookmarks bar')); ?>">Fundus+</a></p>
			<h3 class="fa-bmsec"><?php p($tx('iOS shortcut')); ?></h3>
			<p><?php p($tx('For Safari on iPhone and iPad, in the share menu. It takes the page as you see it. Delete an older “Fundus+” in the Shortcuts app first, then load it on the iPhone or iPad and add it; then switch on once: Settings → Apps → Shortcuts → Advanced → “Allow Running Scripts”.')); ?></p>
			<?php if (($_['shortcut'] ?? '') !== '') { ?><p><a class="fa-bmlink fa-shortcutlink" href="<?php p($_['shortcut']); ?>" download="Fundus+.shortcut"><?php p($tx('Load the iOS shortcut')); ?></a></p><?php } ?>
			<?php if (($_['shortcut'] ?? '') !== '') { ?><div class="fx-srv" id="fa-srvaddr">
				<p><?php p($tx('When adding it, the shortcut asks for the address of your Nextcloud – copy it here:')); ?></p>
				<div class="fx-srv-row"><input class="fx-srv-addr" type="text" readonly value="<?php p($_['serverUrl'] ?? ''); ?>" aria-label="<?php p($tx('Address of your Nextcloud')); ?>"><button type="button" class="fx-srv-copy" title="<?php p($tx('Copy')); ?>" aria-label="<?php p($tx('Copy')); ?>"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg></button></div>
			</div><?php } ?>
			<h3 class="fa-bmsec"><?php p($tx('Android share menu')); ?></h3>
			<p><?php p($tx('For every app on Android, the gallery too. Install the Fundus app from Chrome on the home screen (Chrome menu → “Install app” or “Add to home screen”); then “Fundus” is in the share menu – shared photos open “Collect → Photos”. Your server loads a shared page – of articles behind a paywall only the teaser. For the whole article: select all in it and copy, share it to Fundus and paste it under “Paste content”.')); ?></p>
		</div>
	</section>
</div>

<!-- Collect: note, link, clip, web page, document or file into a folder (js/collect.js fills the body).
     Holds input fields: closes only by its own buttons or Esc, not by a tap beside it. -->
<div id="fa-collect" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop"></div>
	<section class="fa-sheet fa-collect" role="dialog" aria-modal="true" aria-labelledby="fa-collect-title">
		<div class="fa-grip" aria-hidden="true"></div>
		<div class="fa-sheet-head">
			<!-- which account the clip goes into (1.2.3.15, Jo: clips went into another account unnoticed) -->
			<div class="fa-acct-titles"><h2 id="fa-collect-title"><?php p($tx('Collect')); ?></h2><p id="fa-collect-who" class="fa-acct-who"></p></div>
			<button id="fa-collect-x" type="button" class="fa-iconbtn fa-dark" aria-label="<?php p($tx('Close')); ?>">×</button>
		</div>
		<div id="fa-collect-body" class="fa-sheet-body"></div>
		<div class="fa-sheet-foot fa-two">
			<button id="fa-collect-save" type="button" class="fa-primary"><?php p($tx('Collect')); ?></button>
			<button id="fa-collect-cancel" type="button" class="fa-secondary"><?php p($tx('Cancel')); ?></button>
		</div>
	</section>
</div>

<!-- Unsaved changes -->
<div id="fa-ask" class="fa-sheet-wrap" hidden>
	<div class="fa-backdrop"></div>
	<section class="fa-sheet fa-sheet-small" role="alertdialog" aria-modal="true" aria-labelledby="fa-ask-title">
		<div class="fa-sheet-head"><h2 id="fa-ask-title"><?php p($tx('Unsaved changes')); ?></h2></div>
		<div class="fa-sheet-body"><p id="fa-ask-text"><?php p($tx('MiniMark has changes that are not saved yet. If you close it now, they are lost.')); ?></p>
			<label id="fa-ask-field" class="fa-field" hidden><input id="fa-ask-input" type="text" maxlength="40" autocomplete="off" spellcheck="false"></label>
			<label id="fa-ask-checkrow" class="fa-ask-check" hidden><input id="fa-ask-check" type="checkbox"><span id="fa-ask-checktext"></span></label>
		</div>
		<div class="fa-sheet-foot fa-two">
			<button id="fa-ask-discard" type="button" class="fa-secondary"><?php p($tx('Close without saving')); ?></button>
			<button id="fa-ask-keep" type="button" class="fa-primary"><?php p($tx('Keep editing')); ?></button>
		</div>
	</section>
</div>

<div id="fa-toast" class="fa-toast" role="status" hidden></div>
</body>
</html>
