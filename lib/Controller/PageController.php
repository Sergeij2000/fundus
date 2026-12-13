<?php

declare(strict_types=1);

namespace OCA\Fundus\Controller;

use OCA\Fundus\AppInfo\Application;
use OCA\Fundus\Service\FundusFolder;
use OCA\Fundus\Service\Shortcut;
use OCA\Fundus\Service\StatusService;
use OCP\App\IAppManager;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\AppFramework\Http\NotFoundResponse;
use OCP\AppFramework\Http\Response;
use OCP\AppFramework\Http\RedirectResponse;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IL10N;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\IUserSession;
use OCP\Util;

class PageController extends Controller {

	public function __construct(
		IRequest $request,
		private IUserSession $userSession,
		private FundusFolder $folder,
		private IAppManager $appManager,
		private IURLGenerator $url,
		private IL10N $l,
		private StatusService $status,
		private \OCA\Fundus\Service\LangService $lang,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function index(): TemplateResponse {
		$user = $this->userSession->getUser();
		$uid = $user?->getUID() ?? '';
		if ($uid !== '') {
			$this->folder->ensure($uid);
		}
		Util::addTranslations(Application::APP_ID);
		Util::addScript(Application::APP_ID, 'history');   // search history, used by fundus.js
		Util::addScript(Application::APP_ID, 'collect');   // collect dialog, used by fundus.js
		Util::addScript(Application::APP_ID, 'share');   // share list (same entries as the app's share sheet)
		Util::addScript(Application::APP_ID, 'props');   // properties of a Markdown file, used by fundus.js
		Util::addScript(Application::APP_ID, 'swipe');   // drag a clip row to the left to delete it
		Util::addScript(Application::APP_ID, 'tooltip');   // own tooltips in MiniMark's style
		Util::addScript(Application::APP_ID, 'scrolllock');   // the list behind an open dialog stays still
		Util::addScript(Application::APP_ID, 'fundus');
		Util::addStyle(Application::APP_ID, 'fundus');
		$this->addAppHeaders();
		$response = new TemplateResponse(Application::APP_ID, 'main', [
			// MiniMark is served as static files from the app folder (see minimark/.htaccess).
			'minimarkUrl' => $this->appManager->getAppWebPath(Application::APP_ID) . '/minimark/index.html',
			'davRoot' => $this->url->getWebroot() . '/remote.php/dav/files/' . rawurlencode($uid),
			'appUrl' => $this->url->linkToRoute(Application::APP_ID . '.page.browser'),
			// Stored counts (no counting now): the progress shows at once, fresh values follow.
			'initialStatus' => json_encode($this->status->status($uid, true)),
			'bookmarklet' => $this->bookmarklet(),
			'shortcut' => $this->shortcutUrl(),
			// to copy for the iOS shortcut: without https:// – its address field already starts with it
			'serverUrl' => (string)preg_replace('#^https?://#i', '', rtrim($this->url->getBaseUrl(), '/')),
			'extension' => class_exists(\ZipArchive::class) ? $this->url->linkToRoute(Application::APP_ID . '.page.extension') : '',
			'bmVersion' => Shortcut::version($this->appManager->getAppPath(Application::APP_ID) . '/js/bookmarklet.js'),
			'extVersion' => Shortcut::extensionVersion($this->appManager->getAppPath(Application::APP_ID)),
			// Fundus' own language (LangService): the template uses these translations, not Nextcloud's
			'l10n' => $this->l,
			'l10nMap' => $this->jsTranslations(),
			'mmVersion' => $this->minimarkVersion(),
			'filterDefault' => $uid !== '' ? (string)json_encode(\OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class)->get($uid)) : 'null',
			'filterPresets' => $uid !== '' ? (string)json_encode(\OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class)->presets($uid)) : '[]',
			'lang' => $this->lang->current(),
			'langChoice' => $this->lang->choice(),
			'geocode' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class)->enabled($uid),
			'covers' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->enabled($uid),
			'netGeocode' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->geocoding(),
			'netCovers' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->covers(),
			'settings' => $this->url->linkToRoute('settings.PersonalSettings.index', ['section' => 'fundus']),
		]);
		// MiniMark opens in a frame on this page; it comes from this server.
		$csp = new ContentSecurityPolicy();
		$csp->addAllowedFrameDomain("'self'");
		$csp->addAllowedImageDomain('blob:');   // printing: the pages of a PDF as pictures (js/share.js)
		$response->setContentSecurityPolicy($csp);
		return $response;
	}

	/**
	 * The standalone app (PWA): its own full page without Nextcloud's interface. Public so
	 * that a signed-out visitor gets Fundus' own sign-in screen instead of Nextcloud's
	 * redirect; the data behind it (the API) still requires a signed-in user.
	 */
	/**
	 * Android shared something to the app before its service worker was there (it takes such shares
	 * itself, photos included): the text and address go on to the app page; photos cannot (nothing is
	 * stored on the server unconfirmed).
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	public function appShared(): RedirectResponse {
		$q = [];
		foreach (['share_title', 'share_text', 'share_url'] as $k) {
			$v = $this->request->getParam($k, '');
			if (is_string($v) && $v !== '') {
				$q[$k] = mb_substr($v, 0, 4000);
			}
		}
		return new RedirectResponse($this->url->linkToRoute(Application::APP_ID . '.page.app') . ($q !== [] ? '?' . http_build_query($q) : ''));
	}

	#[PublicPage]
	#[NoCSRFRequired]
	public function app(): TemplateResponse {
		$user = $this->userSession->getUser();
		$uid = $user?->getUID() ?? '';
		if ($uid !== '') {
			$this->folder->ensure($uid);
		}
		$web = $this->appManager->getAppWebPath(Application::APP_ID);
		$v = $this->appManager->getAppVersion(Application::APP_ID);
		$root = $this->url->getWebroot();
		$appPath = $this->url->linkToRoute(Application::APP_ID . '.page.app');
		$response = new TemplateResponse(Application::APP_ID, 'app', [
			'uid' => $uid,
			// the name signed in with (may differ from the user id): the device password belongs to it
			'loginName' => $uid !== '' ? (string)(\OCP\Server::get(\OCP\ISession::class)->get('loginname') ?? $uid) : '',
			'displayName' => $user?->getDisplayName() ?? '',
			'version' => $v,
			'iconVersion' => Application::ICON_VERSION,
			'web' => $web,
			'api' => rtrim($this->url->linkToRoute(Application::APP_ID . '.page.index'), '/'),
			'root' => $root,
			'desktop' => $this->url->linkToRoute(Application::APP_ID . '.page.index'),
			// place names, covers, mail, OCR: in the personal settings (1.1.1.127)
			'settings' => $this->url->linkToRoute('settings.PersonalSettings.index', ['section' => 'fundus']),
			'manifest' => $this->url->linkToRoute(Application::APP_ID . '.pwa.manifest') . '?v=' . $v,
			'login' => $this->url->linkToRoute('core.login.showLoginForm', ['redirect_url' => $appPath]),
			// silent sign-in again from the "stay signed in" cookie (hidden frame, ends at a tiny page)
			'relogin' => $this->url->linkToRoute('core.login.showLoginForm', ['redirect_url' => $this->url->linkToRoute('core.CSRFToken.index')]),
			'minimark' => $web . '/minimark/index.html',
			'dav' => $root . '/remote.php/dav/files/' . rawurlencode($uid),
			'host' => $this->request->getServerHost(),
			'initialStatus' => json_encode($uid !== '' ? $this->status->status($uid, true) : null),
			'l10n' => $this->appStrings(),
			'nonce' => $this->cspNonce(),
			'sw' => $this->url->linkToRoute(Application::APP_ID . '.pwa.serviceWorker') . '?v=' . $v,
			'bookmarklet' => $uid !== '' ? $this->bookmarklet() : '',
			'shortcut' => $this->shortcutUrl(),
			// to copy for the iOS shortcut: without https:// – its address field already starts with it
			'serverUrl' => (string)preg_replace('#^https?://#i', '', rtrim($this->url->getBaseUrl(), '/')),
			'extension' => class_exists(\ZipArchive::class) ? $this->url->linkToRoute(Application::APP_ID . '.page.extension') : '',
			'bmVersion' => Shortcut::version($this->appManager->getAppPath(Application::APP_ID) . '/js/bookmarklet.js'),
			'extVersion' => Shortcut::extensionVersion($this->appManager->getAppPath(Application::APP_ID)),
			'lang' => $this->lang->current(),
			'langChoice' => $this->lang->choice(),
			'geocode' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class)->enabled($uid),
			'covers' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->enabled($uid),
			'netGeocode' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->geocoding(),
			'netCovers' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->covers(),
			'mmVersion' => $this->minimarkVersion(),
			'filterDefault' => $uid !== '' ? (string)json_encode(\OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class)->get($uid)) : 'null',
			'filterPresets' => $uid !== '' ? (string)json_encode(\OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class)->presets($uid)) : '[]',
		], TemplateResponse::RENDER_AS_BLANK);
		// For the service worker: which version and user this page was made for (it keeps only
		// pages of a signed-in user and notices when a fresh page differs from the kept one).
		$response->addHeader('X-Fundus-Version', (string)$v);
		$response->addHeader('X-Fundus-User', $uid);
		// Never from the browser cache: after an update the app must get the page that names
		// the new script and style files.
		$response->addHeader('Cache-Control', 'no-store');
		$csp = new ContentSecurityPolicy();
		$csp->addAllowedFrameDomain("'self'");   // MiniMark
		$csp->addAllowedFrameDomain('https:');   // every link opens inside the app (1.1.2.19) – in a sandboxed frame (js/app.js webTarget)
		$csp->addAllowedMediaDomain("'self'");    // video and audio straight from WebDAV
		$csp->addAllowedImageDomain("'self'");
		$csp->addAllowedImageDomain('blob:');   // printing: the pages of a PDF as pictures (js/share.js)
		if (method_exists($csp, 'addAllowedWorkerSrcDomain')) {
			$csp->addAllowedWorkerSrcDomain("'self'");   // service worker
		}
		// Our script file must be allowed by 'self' (and carries the nonce as well): with
		// 'strict-dynamic' Nextcloud would ignore 'self' and block it – the page stayed blank.
		if (method_exists($csp, 'useStrictDynamic')) {
			$csp->useStrictDynamic(false);
		}
		if (method_exists($csp, 'useStrictDynamicOnScripts')) {
			$csp->useStrictDynamicOnScripts(false);
		}
		$response->setContentSecurityPolicy($csp);
		return $response;
	}

	/**
	 * The app page for collecting from the browser (bookmarklet, iOS shortcut, extension; 1.0.4.62):
	 * an address the service worker does not keep, so collecting always runs the server's current
	 * version. Before, /web?collect=1 came from the copy kept in the browser – in Safari that copy can
	 * be several versions old (Safari keeps its own, apart from the app on the home screen), and the
	 * first collecting after an update ran its old faults (Fundus stayed open instead of going back).
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	public function collectPage(): TemplateResponse {
		return $this->app();
	}

	/**
	 * The same app page at an address OUTSIDE the installed app's scope (/app), so the
	 * "Fundus app" button on the desktop page opens it in the browser, not in an installed app.
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	public function browser(): TemplateResponse {
		return $this->app();
	}

	/**
	 * The bookmarklet as a javascript: link (js/bookmarklet.js without comments and line breaks).
	 * It sends the page as a form to /collect/in of THIS server, which opens /web?collect=1.
	 */
	private function bookmarklet(): string {
		return 'javascript:' . rawurlencode($this->bookmarkletSource());
	}

	/** js/bookmarklet.js without comments and line breaks, with this server's receiving address. */
	private function bookmarkletSource(): string {
		return Shortcut::source($this->appManager->getAppPath(Application::APP_ID) . '/js/bookmarklet.js',
			$this->url->linkToRouteAbsolute(Application::APP_ID . '.page.collectIn'));
	}

	/** "&back=…" for the collect page: the article's address (http/https only) to return to. */
	private function backParam(string $back): string {
		if ($back === '1') {
			return '&back=1';
		}
		if (strlen($back) <= 2000 && preg_match('#^https?://[^\s]+$#i', $back)) {
			return '&back=' . rawurlencode($back);
		}
		return '';
	}

	/**
	 * The signed iPhone shortcut the update script put into the app (shortcut/fundus.shortcut), if
	 * there and made for this server. shortcut/target says for which: "*" = every server (asks for
	 * the address when it is added, 1.0.4.6+), otherwise a host. Without it the shortcut is an older
	 * one with cloud.example.com built in – another server does not offer it (it would collect there).
	 */
	private function shortcutFile(): string {
		$dir = $this->appManager->getAppPath(Application::APP_ID) . '/shortcut/';
		$f = $dir . 'fundus.shortcut';
		if (!is_file($f)) {
			return '';
		}
		$target = is_file($dir . 'target') ? trim((string)@file_get_contents($dir . 'target')) : 'cloud.example.com';
		return ($target === '*' || strcasecmp($target, $this->request->getServerHost()) === 0) ? $f : '';
	}

	/** Address of the shortcut download, '' when the app has none (update script without a Mac to sign). */
	private function shortcutUrl(): string {
		return $this->shortcutFile() !== '' ? $this->url->linkToRoute(Application::APP_ID . '.page.shortcut') : '';
	}

	/**
	 * The Chrome extension "Fundus+" (desktop; button, right-click menu, Alt+Shift+F),
	 * made for this server: a zip to unpack and load in chrome://extensions.
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function extension(): Response {
		$app = $this->appManager->getAppPath(Application::APP_ID);
		$zip = Shortcut::extensionZip($app, $this->url->linkToRouteAbsolute(Application::APP_ID . '.page.collectIn'),
			$this->appManager->getAppVersion(Application::APP_ID));
		if ($zip === '') {
			return new NotFoundResponse();
		}
		$r = new DataDownloadResponse($zip, 'fundus-extension.zip', 'application/zip');
		$r->addHeader('Cache-Control', 'no-store');
		return $r;
	}

	/**
	 * The iPhone/iPad shortcut "Fundus+" (share menu of Safari), signed on the Mac by
	 * update_fundus.sh and uploaded with the app. Opened on the iPhone, iOS offers to add it.
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function shortcut(): Response {
		$f = $this->shortcutFile();
		if ($f === '') {
			return new NotFoundResponse();
		}
		// iOS names the shortcut after the file: "Fundus+" (plain ASCII, encoded as %2B so no client reads a space)
		$r = new DataDownloadResponse((string)file_get_contents($f), 'Fundus+.shortcut', 'application/octet-stream');
		$r->addHeader('Content-Disposition', "attachment; filename=\"Fundus+.shortcut\"; filename*=UTF-8''" . rawurlencode('Fundus+.shortcut'));
		$r->addHeader('Cache-Control', 'no-store');
		return $r;
	}

	/**
	 * The bookmarklet sends the page here as a form. Public: the form comes from another site, so
	 * the browser does not send the Nextcloud sign-in along. Nothing is stored or done here – the
	 * page only hands the data to the browser (js/handoff.js) and opens Fundus, signed in as usual,
	 * where the collect dialog takes it.
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	public function collectIn(): TemplateResponse {
		// This page is reached by a form sent from another site (the bookmarklet). The browser sends
		// no Nextcloud cookies with it, so Nextcloud starts an empty session – and its cookie would
		// replace the real one: every open Fundus window looked signed out afterwards. The page
		// needs no session: no cookies go back.
		if (!headers_sent()) {
			header_remove('Set-Cookie');
		}
		$s = fn (string $k, int $max) => mb_substr((string)$this->request->getParam($k, ''), 0, $max);
		$data = [
			'url' => $s('url', 4000), 'title' => $s('title', 500), 'selection' => $s('selection', 200000),
			'html' => strlen((string)$this->request->getParam('html', '')) <= 8000000 ? (string)$this->request->getParam('html', '') : '',
			'pages' => [],
			// which version of the bookmarklet/shortcut sent this (old ones: none) – an outdated one gets a hint
			'sv' => preg_match('/^[0-9a-f]{1,16}$/', (string)$this->request->getParam('sv', '')) ? (string)$this->request->getParam('sv', '') : '',
			'via' => in_array($this->request->getParam('via', ''), ['shortcut', 'extension'], true) ? (string)$this->request->getParam('via', '')
				: ((string)$this->request->getParam('back', '') !== '' ? 'shortcut' : 'bookmark'),
			// the Chrome extension's id: it closes its window when the dialog is done
			'ext' => preg_match('/^[a-p]{32}$/', (string)$this->request->getParam('ext', '')) ? (string)$this->request->getParam('ext', '') : '',
			'xv' => preg_match('/^[0-9a-f]{1,16}$/', (string)$this->request->getParam('xv', '')) ? (string)$this->request->getParam('xv', '') : '',
		];
		// further pages of the article, loaded by the bookmarklet (JSON: [{url, html}])
		$pages = json_decode((string)$this->request->getParam('pages', ''), true);
		if (is_array($pages)) {
			foreach (array_slice($pages, 0, 10) as $p) {
				if (is_array($p) && is_string($p['url'] ?? null) && is_string($p['html'] ?? null) && preg_match('#^https?://#i', $p['url'])) {
					$data['pages'][] = ['url' => mb_substr($p['url'], 0, 4000), 'html' => $p['html']];
				}
			}
		}
		$web = $this->appManager->getAppWebPath(Application::APP_ID);
		$response = new TemplateResponse(Application::APP_ID, 'handoff', [
			'data' => json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
			// from the iPhone shortcut (same tab): back to the article when the dialog closes
			'target' => $this->url->linkToRoute(Application::APP_ID . '.page.collectPage') . '?collect=1'
				. $this->backParam((string)$this->request->getParam('back', '')),
			'script' => $web . '/js/handoff.js?v=' . $this->appManager->getAppVersion(Application::APP_ID),
			'nonce' => $this->cspNonce(),
			'text' => $this->l->t('Loading …'),
			'lang' => $this->lang->current(),
		], TemplateResponse::RENDER_AS_BLANK);
		$response->addHeader('Cache-Control', 'no-store');
		$csp = new ContentSecurityPolicy();
		if (method_exists($csp, 'useStrictDynamic')) {
			$csp->useStrictDynamic(false);
		}
		if (method_exists($csp, 'useStrictDynamicOnScripts')) {
			$csp->useStrictDynamicOnScripts(false);
		}
		$response->setContentSecurityPolicy($csp);
		return $response;
	}

	/** Nextcloud's per-request script nonce (no public API for it; empty if unavailable). */
	private function cspNonce(): string {
		try {
			$m = \OCP\Server::get(\OC\Security\CSP\ContentSecurityPolicyNonceManager::class);
			return (string)$m->getNonce();
		} catch (\Throwable $e) {
			return '';
		}
	}

	/** Texts of the app page, translated, handed to app.js as one object. */
	/** The bundled MiniMark's version (its const VERSION in minimark/index.html), '' if not found. */
	private function minimarkVersion(): string {
		$f = $this->appManager->getAppPath(Application::APP_ID) . '/minimark/index.html';
		$h = @fopen($f, 'rb');
		if ($h === false) {
			return '';
		}
		$head = (string)fread($h, 800000);   // the constant stands in the first part of the file
		fclose($h);
		return preg_match('/const VERSION\s*=\s*["\']([0-9.]+)["\']/', $head, $m) ? $m[1] : '';
	}

	/** The translations for fundus.js on the Fundus page (Fundus' language, see LangService); English: none. */
	private function jsTranslations(): object {
		if ($this->lang->current() !== 'de') {
			return new \stdClass();
		}
		$j = json_decode((string)@file_get_contents($this->appManager->getAppPath(Application::APP_ID) . '/l10n/de.json'), true);
		return (object)(is_array($j['translations'] ?? null) ? $j['translations'] : []);
	}

	private function appStrings(): array {
		$keys = [
			'Search', 'Search in Fundus …', 'Filter', 'Account', 'Sign in with Nextcloud',
			'Search your files in Nextcloud and collect finds.',
			'Once, with password and confirmation code. Fundus then stays signed in.',
			'{n} matches', '1 match', 'No matches.', 'Recently changed', 'best first', 'newest first',
			'oldest first', 'name A–Z', 'name Z–A', 'Show more', 'Search failed. Please try again.', 'Search {t}', 'Sign-in {t}', 'tries: {list}', 'silent sign-in {t}', 'Server {t}', 'Network {t}', 'Display {t}', 'list {t}', 'words {t}', '{n} candidates', 'data {t}', 'checking {t}', '{n} shared', 'ranking {t}', '{n} texts, {mb}', 'page {t}', 'texts {t}', 'snippets {t}', 'Server: {steps}',
			'Reset', 'Type', 'Folder', 'All folders', 'Period', 'From', 'To', 'Sort', 'Show {n} matches',
			'Save as default', 'Saved as default – “Reset” brings it back', 'Could not save the default', 'Size log', 'Copied to the clipboard', 'Hide filters', 'Show filters', 'Zoom', 'Larger', 'Smaller', 'Back to 100 %', 'Not read yet',
			'Best match', 'Newest first', 'Oldest first', 'Name A–Z', 'Name Z–A', 'Recently recognised', 'recently recognised', 'Back to the top', 'One page up', 'One page down', 'Show or hide the mail head', 'List position', 'Settings', 'Theme', 'Automatic: like this device', 'Always light', 'Always dark', 'Light', 'Dark',
			'Saved filters', 'Long press to delete', 'Save as …', 'Keeps this filter under a name of your own – shown at the top of the filter.', 'Could not save the filter', 'Save filter as …', 'Kinds, folder, period and order are kept under this name. The same name again replaces it.', 'e.g. Scans 2026', 'With the search “{q}”', 'No name – nothing saved', 'Saved as “{name}”', 'Delete saved filter?', '“{name}” deleted', 'Choose …', 'Save', 'Cancel', 'Delete',
			'All', 'Folders', 'File names', 'PDF', 'Office', 'Text & Markdown', 'Images & videos', 'Images', 'Videos',
			'Music & audio', 'E-mail', 'Other',
			'from {date}', 'until {date}', 'Remove filter', 'Recording files', 'Indexing contents',
			'About {n} minutes left', 'About {n} hours left', 'About {n} days left', 'A few minutes left',
			'Back to the search', 'Share', 'Send the file', 'Send as a web page', 'Readable on any device, with all pictures', 'The web page could not be made.', 'The web page could not be shared.', 'Send a public link', 'Opens without signing in · read only · valid for 2 days', 'Send the internal link', 'Opens only with a Nextcloud sign-in', 'unsaved changes are not included', 'Sharing was not allowed. Please try again.', 'This browser does not share this kind of file – please send a link.', 'The file could not be shared.', 'Loading … {p}', 'This kind of file cannot be shared here – please send a link.', 'Send now', 'Link copied: {url}', 'Creating the link …', 'The public link could not be created: {err}', 'Send link now', 'valid until {date}', 'Edit', 'Done', 'Remove from history', 'Clear history', 'Really clear the whole history?', 'Opened in MiniMark', 'saved',
			'Unsaved changes', 'MiniMark has changes that are not saved yet. If you close it now, they are lost.',
			'Close without saving', 'Keep editing', 'Collect',
			'Open the computer view', 'Sign out', 'Signed in as {name}', 'Signed in to {server} as {name}', 'Signed in again as {name}', 'Sign-in log', 'Close', 'Folder',
			'content follows', 'name only', 'content could not be read', 'shared by {user}', 'Show matches', 'This file was deleted. Saving creates it anew.', '“{name}” was deleted.',
			'Not read', 'Server address copied: {addr}', 'When adding it, the shortcut asks for the address of your Nextcloud – copy it here:', 'Address of your Nextcloud', 'Copy', 'Title (optional – taken from the photos)', 'Place names', 'Off', 'On', 'Photos with coordinates only: look up the place name at OpenStreetMap. Only the coordinates are sent.', 'Previous file', 'Next file', '{place} on {date} at {time}', 'Taken: {when}', 'The photos could not be fetched ({reason}). Try again in a moment.', '{n} of {all} photos could not be fetched ({reason}).', 'a photo arrived empty or too large', 'a photo was no JPEG, PNG or HEIC picture', 'too many photos are waiting on the server', 'The photos did not arrive: {reason}.', 'No photos arrived from the shortcut. Delete “Fundus+” in the Shortcuts app and add it again with the address from “Manage Fundus+” (it carries your photo key).', 'In the share window choose “Print”.', 'In the Nextcloud Files app, with all its menus', 'Print', 'The document itself, page by page', 'Preparing … {p}', 'Preparing …', 'The document could not be prepared for printing.', 'Print now', 'The print window was blocked.', '{n} of {all}', 'Previous image', 'Next image', 'Fetching the photos …', 'The photos could not be fetched. Try again in a moment.', 'The photos did not arrive. Give the shortcut the address from “Manage Fundus+” (delete it and add it again).', 'This shortcut is outdated: load it again in “Manage Fundus+” and add it with the address shown there.', 'Copied.', 'New key made. Add the shortcut again with this line.', 'The key could not be renewed.', 'Taken on {date} at {time}', 'Photos', 'Choose photos …', 'Add photos …', 'Photo', 'Preparing the photos …', 'Preparing photo {n} of {all} …', 'Please choose at least one photo.', 'Taken on {date}', '{d}° N', '{d}° S', '{d}° E', '{d}° W', 'Photos of {date}', 'Photo of {date}', 'Please also delete the photo in the clip below.', '“{name}” could not be read: {error}', 'Each photo is made smaller (at most {w} × {h} pixels); when and where it was taken goes below it. You can still write in the clip below.', 'Signing in …', 'MiniMark on its own, with all its menus', 'Please save your changes first.', 'Open in its own browser tab', 'Find in the text', 'Save on this device', 'A copy of the file, e.g. in Downloads', 'Saved: {name}', 'The file could not be saved.', 'Convert into a clip', 'MiniMark converts it, pictures included – the clip goes next to it', 'Fundus always in German', 'Fundus always in English', 'Language', 'Automatic', 'Automatic: German only when Nextcloud and this device are set to German', 'The app file (js/app.js) was not loaded. Please open the app again; if this message stays, the server blocks the script.', 'Tap opens the folder', 'No folders in here.', 'Choose “{name}”', 'All files', 'All folders', 'Choose folder …', 'No connection to the server.', 'Add to favorites', 'Remove from favorites', 'Favorites', 'The favorite could not be saved.', 'Too large to read', 'Reading broke off several times', 'Could not be opened (several tries)', 'PDF reader missing on the server', 'PHP extension zip missing on the server', 'PHP extension exif missing on the server', 'No room for a temporary copy on the server', 'Reason unknown (read before 1.0.2.6)', 'Encrypted', 'Error: {msg}',
			'Your sign-in has expired.', 'Show contents of this folder', 'Clear search', '{done} of {total}', 'Back', '{n} entries', '1 entry',
			'Loading …', 'Open in Nextcloud', 'This file cannot be played here.', 'The file could not be loaded.', 'Several possible', 'Larger', 'Smaller', 'Previous match', 'Next match', 'Searching …', 'Loading the new version …', 'The server is busy for a moment – trying again …',
			'Fundus first records all names, so you find files by their name right away, and then indexes the contents, newest first.',
			// collect dialog (js/collect.js)
			'Paste content', 'Paste here (tap and hold, or ⌘V / Ctrl+V)', 'From the clipboard', 'The clipboard is empty.', 'Taken: {chars} characters, {n} pictures.', 'The clipboard could not be read. Tap and hold the field and choose “Paste”.', 'The page comes from the clipboard, as you copied it.', 'Only the teaser: the article is for subscribers. For the whole text: select all in the browser, copy, and use “Paste content” here.', 'Clip', 'Selection', 'Simplified page', 'Complete page', 'Folder', 'e.g. Heise or /Work/Clips', 'Tags', 'separated by commas', 'Fundus loads the page and keeps its main text and images (without menus and ads).', 'Fundus keeps the whole page with its images – also menus and the like.', 'The files are uploaded into the folder.', 'The page comes from your browser, as you see it – also parts only visible when signed in.', 'The folders could not be loaded: {err}', 'New folder “{name}”', 'Please choose a folder.', 'Saved in “{folder}”.', 'Bookmark button “Collect in Fundus”', 'It collects the page you are reading – as you see it, also articles behind a paywall you are signed in to. Marked text comes along as a quote.', 'Mac (Safari, Chrome): drag the button below onto the bookmarks bar. Then click it on any page.', 'iPhone and iPad: the shortcut “Fundus+” brings the same into the share menu of Safari. Load it on the iPhone: here or in the account menu of the Fundus app.', 'Load the iPhone shortcut “Fundus+”', 'Manage “Fundus+”', 'Open Fundus in Nextcloud', 'Bookmark', 'For Safari and other browsers on the Mac or PC. It takes the page as you see it – also articles behind a paywall you are signed in to; marked text comes along as a quote. Drag the button onto the bookmarks bar, then click it on any page.', 'Chrome extension', 'For Chrome on the Mac or PC. It takes the page like the bookmark and adds a button next to the address bar, “Fundus+” in the right-click menu and the keys Alt+Shift+F. Load it, unpack it and keep the folder; in chrome://extensions switch on “Developer mode”, choose “Load unpacked” and pick the folder.', 'Load the Chrome extension', 'iOS shortcut', 'For Safari on iPhone and iPad, in the share menu. It takes the page as you see it. Delete an older “Fundus+” in the Shortcuts app first, then load it on the iPhone or iPad and add it; then switch on once: Settings → Apps → Shortcuts → Advanced → “Allow Running Scripts”.', 'Load the iOS shortcut', 'Android share menu', 'For every app on Android. Install the Fundus app from Chrome on the home screen (Chrome menu → “Install app” or “Add to home screen”); then “Fundus” is in the share menu. Your server loads the shared page – of articles behind a paywall only the teaser. For the whole article: select all in it and copy, share it to Fundus and paste it under “Paste content”.', 'Your Chrome extension “Fundus+” is outdated', 'It still works, but newer things are missing. Load it anew, unpack it over the old folder and click “Reload” at the extension in chrome://extensions.', 'Load the extension', 'Copy the code', 'no connection', 'Code copied', 'Could not copy', 'Your shortcut “Fundus+” is outdated', 'Your bookmark button “{name}” is outdated', 'It still works, but newer things are missing. Delete the old “Fundus+” in the Shortcuts app first, then load it anew.', 'It still works, but newer things are missing. Set it up anew: account menu → bookmark button, drag it onto the bookmarks bar and delete the old one.', 'Later', 'OK', 'Load the shortcut', 'Delete clip?', 'Delete', '“{name}” goes into the trash bin of Nextcloud.', '“{name}” is in the trash bin.', 'Could not delete: {err}', '{n} clips are in the trash bin.', 'Collect in Fundus', 'Drop here to collect in Fundus', 'This link cannot be opened.', 'This page is not encrypted (http) and cannot be shown inside Fundus. The share button opens it in the browser.', 'Page stays empty? The share button opens it in the browser.', 'This link leads back to your server in a way Fundus does not open.', 'Open in the browser', 'Outside Fundus, in your browser', 'Send the link', 'The address of the page', 'Drag me onto the bookmarks bar', 'The page comes from your browser, as you see it – also parts only visible when signed in. Main text and images go into the binder.', 'Binders', 'Files', 'Search in', 'Search in binders …', 'All binders', '1 binder', '{n} binders', 'recently used first', 'Rename or delete', 'Name', 'Rename', 'Delete binder', 'Deleting moves the binder with everything in it into the trash bin of Nextcloud.', 'Really delete “{name}”?', 'Deleting …', 'Renamed to “{name}”.', '“{name}” is in the trash bin.', 'changed {date}', 'No binders yet – a new one is made with “Collect”.', 'Loading …', 'Binder', 'Choose or name a new binder …', 'Open', 'Open binder', 'New binder “{name}”', 'Note', 'Link', 'Clip', 'Web page', 'Document', 'File', 'Web address', 'Text', 'Marked text', 'Source (web address)', 'Title', 'Title (optional)', 'Title (optional – taken from the page)', 'Choose files …', 'Documents', 'Remove', 'Fundus loads the page and keeps its main text and images in the binder (without menus and ads).', 'The file stays where it is; the binder gets a link to it.', 'The files are uploaded into the binder.', 'The binders could not be loaded: {err}', 'Saving web pages is not available on this server.', 'No connection to the server.', 'Please choose a binder.', 'Please write something.', 'Store as original', 'Convert into a clip', 'Choose a file …', 'Converting “{name}” …', 'The file could not be converted: {error}', 'Please choose a file.', 'Discard clip?', 'Markdown, Word, PDF or HTML – MiniMark converts it, images included; you can still edit it below.', 'Last clip “{name}”: frame {a} · MiniMark loaded {b} · shown {c} · from the offline store: {store}', 'yes', 'no', 'unknown', 'file {mb} read in {t}', 'waiting', 'installing', 'none', 'MiniMark {mm} · helper {sw} · progress reports {n} (size {size})', 'Discard', 'Keep writing', 'Discard note?', 'The text you wrote will be lost.', 'The note could not be read.', 'Please paste the text you want to keep.', 'Please enter a web address (https://…).', 'Please choose at least one file.', 'Please choose a file.', 'Loading the page …', 'Saving …', 'Saving the clip …', 'Converting pictures … {n} of {total}', 'Saving failed.', 'Collected in “{name}”.', '{n} images kept.', '1 image kept.', '1 image could not be loaded and stays a web address.', '{n} images could not be loaded and stay web addresses.', '1 large picture is still being loaded and appears in the clip shortly.', 'Properties', 'Source', 'Author', 'Collected', 'Created', 'Add a tag …', 'Create “{tag}”', 'Remove tag {tag}', 'Save your changes in MiniMark first.', 'Saved', '{n} large pictures are still being loaded and appear in the clip shortly.', 'Sharing failed: {err}', 'Took {s} s: sending {t} s · pictures {p} s · page {c} s · file {w} s · index {i} s · rest {o} s', 'pictures in the browser {c} s, saving them {s} s (server {v} s)', 'Collect more', 'Done', 'Cancel', 'Add to a binder', 'A link in a Fundus binder – the file stays where it is', 'The uploaded file was not found.', 'The file was not found.', 'The page could not be loaded: {err}', 'The page is too large.', 'The binder was not found.', 'The binder could not be created: {err}', 'Folder', 'Collect', 'Type', 'No matches.', 'Search failed. Please try again.', 'Search in Fundus …', 'Loading … {p}',
		];
		// every string Fundus has a translation for, not only those listed here: a text added to the
		// app and forgotten in this list stayed English (Manage Fundus+, the place names switch, 1.0.4.58)
		$j = json_decode((string)@file_get_contents($this->appManager->getAppPath(Application::APP_ID) . '/l10n/de.json'), true);
		if (is_array($j['translations'] ?? null)) {
			$keys = array_merge($keys, array_map('strval', array_keys($j['translations'])));
		}
		$out = [];
		foreach (array_unique($keys) as $k) {
			// texts with %s placeholders belong to server pages (admin page, 1.1.1.71): without their
			// values PHP refuses to fill them in – the whole app page failed with an internal error
			// (1.1.1.75, Jo). The app never uses them.
			if (str_contains($k, '%')) {
				continue;
			}
			// Nextcloud refuses "|" in translations and hands back its complaint instead (1.1.8.2: the row
			// "One of them – also ODER or |" of the search table read "Can not use pipe character …"):
			// such texts straight from the German file
			if (str_contains($k, '|')) {
				$out[$k] = $this->lang->current() === 'de' && is_string($j['translations'][$k] ?? null) ? $j['translations'][$k] : $k;
				continue;
			}
			try {
				$out[$k] = $this->l->t($k);
			} catch (\Throwable $e) {
				$out[$k] = $k;
			}
		}
		return $out;
	}

	/**
	 * Head tags so Fundus can be installed as its own app (PWA). Nextcloud adds its own
	 * manifest and icons for the whole site; fundus.js removes those on this page, so the
	 * installed icon is Fundus and it starts in Fundus.
	 */
	private function addAppHeaders(): void {
		$img = $this->appManager->getAppWebPath(Application::APP_ID) . '/img/pwa/';
		$v = $this->appManager->getAppVersion(Application::APP_ID);
		Util::addHeader('link', [
			'rel' => 'manifest',
			'href' => $this->url->linkToRoute(Application::APP_ID . '.pwa.manifest') . '?v=' . $v,
			'data-fundus' => '1',
		]);
		Util::addHeader('link', ['rel' => 'apple-touch-icon', 'sizes' => '180x180', 'href' => $img . 'icon-180.png?v=' . Application::ICON_VERSION, 'data-fundus' => '1']);
		Util::addHeader('meta', ['name' => 'apple-mobile-web-app-capable', 'content' => 'yes']);
		Util::addHeader('meta', ['name' => 'mobile-web-app-capable', 'content' => 'yes']);
		Util::addHeader('meta', ['name' => 'apple-mobile-web-app-title', 'content' => 'Fundus']);
	}
}
