<?php

declare(strict_types=1);

namespace OCA\Fundus\Controller;

use OCA\Fundus\AppInfo\Application;
use OCP\App\IAppManager;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IL10N;
use OCP\IRequest;
use OCP\IURLGenerator;

/**
 * Web app manifest: lets phones and computers install Fundus as its own app
 * (home screen icon, starts straight in Fundus, no browser bar).
 * Public on purpose: browsers fetch manifests without cookies; it holds no user data.
 */
class PwaController extends Controller {

	public function __construct(
		IRequest $request,
		private IURLGenerator $url,
		private IAppManager $appManager,
		private IL10N $l,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	public function manifest(): JSONResponse {
		$start = $this->url->linkToRoute(Application::APP_ID . '.page.app');
		$img = $this->appManager->getAppWebPath(Application::APP_ID) . '/img/pwa/';
		$version = $this->appManager->getAppVersion(Application::APP_ID);
		$response = new JSONResponse([
			'id' => $start,
			'name' => 'Fundus',
			'short_name' => 'Fundus',
			'description' => $this->l->t('Search and collect your files in Nextcloud'),
			// Only the app page itself: other Nextcloud pages (and the /web address of the same page,
			// used by the desktop button) are not taken over by an installed Fundus app.
			'scope' => $start,
			'start_url' => $start . '?source=pwa',
			'display' => 'standalone',
			// A link into the app (e.g. "Collect in the Fundus app" after the bookmarklet) brings the
			// open app window to the front instead of opening a second one (js/app.js: launchQueue).
			'launch_handler' => ['client_mode' => ['focus-existing', 'auto']],
			// Android: "Fundus" in the share menu of every app – also of the gallery: a shared page or
			// photos open the collect dialog (js/app.js shareIn() / photosIn()). POST (photos need it):
			// the service worker takes it (js/sw.js shareTarget()) – nothing is saved before the dialog
			// is confirmed; without the worker the server passes the text on (PageController::appShared()).
			'share_target' => [
				'action' => $start,
				'method' => 'POST',
				'enctype' => 'multipart/form-data',
				'params' => [
					'title' => 'share_title', 'text' => 'share_text', 'url' => 'share_url',
					'files' => [['name' => 'photos', 'accept' => ['image/*', '.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp', '.gif']]],
				],
			],
			'background_color' => '#242424',
			'theme_color' => '#242424',
			'icons' => [
				// computers (Ubuntu, Windows) show the "any" icon as it is: rounded corners drawn in, as MiniMark's
				// (1.1.2.73, Jo); phones cut the full-bleed "maskable" one themselves
				['src' => $img . 'icon-any-192.png?v=' . Application::ICON_VERSION, 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
				['src' => $img . 'icon-any-512.png?v=' . Application::ICON_VERSION, 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
				['src' => $img . 'icon-192.png?v=' . Application::ICON_VERSION, 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'maskable'],
				['src' => $img . 'icon-512.png?v=' . Application::ICON_VERSION, 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
			],
		]);
		$response->addHeader('Content-Type', 'application/manifest+json; charset=utf-8');
		$response->cacheFor(3600);
		return $response;
	}

	/**
	 * The app's service worker (js/sw.js with the installed version filled in). Served from the
	 * app's route folder, so it may control the app page next to it. Never cached: the browser
	 * must see a new version at once – the version inside makes every update a changed file.
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	public function serviceWorker(): DataDisplayResponse {
		$version = $this->appManager->getAppVersion(Application::APP_ID);
		$file = $this->appManager->getAppPath(Application::APP_ID) . '/js/sw.js';
		$js = str_replace('__VERSION__', $version, (string)@file_get_contents($file));
		$response = new DataDisplayResponse($js, 200, [
			'Content-Type' => 'text/javascript; charset=utf-8',
			'Cache-Control' => 'no-cache, no-store, must-revalidate',
		]);
		$csp = new ContentSecurityPolicy();
		$csp->addAllowedConnectDomain("'self'");
		$response->setContentSecurityPolicy($csp);
		return $response;
	}
}
