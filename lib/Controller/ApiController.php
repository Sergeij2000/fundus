<?php

declare(strict_types=1);

namespace OCA\Fundus\Controller;

use OCA\Fundus\AppInfo\Application;
use OCA\Fundus\Service\ExcludeService;
use OCA\Fundus\Service\HistoryService;
use OCA\Fundus\Service\CollectService;
use OCA\Fundus\Service\PublicLinkService;
use OCA\Fundus\Service\QueueService;
use OCA\Fundus\Service\SearchService;
use OCA\Fundus\Service\StatusService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\App\IAppManager;
use OCP\IRequest;
use OCP\IUserSession;
use Psr\Log\LoggerInterface;

class ApiController extends Controller {

	public function __construct(
		IRequest $request,
		private IUserSession $userSession,
		private SearchService $search,
		private StatusService $status,
		private QueueService $queue,
		private LoggerInterface $logger,
		private ExcludeService $excludes,
		private IAppManager $appManager,
		private HistoryService $history,
		private PublicLinkService $publicLinks,
		private CollectService $collector,
		private \OCP\Files\IRootFolder $root,
		private \OCP\IL10N $l,
		private \OCA\Fundus\Service\PropsService $props,
		private \OCA\Fundus\Service\PinService $pins,
		private \OCA\Fundus\Service\LangService $lang,
		private \OCA\Fundus\Service\StillService $stills,
		private \OCA\Fundus\Service\PrivacyService $privacy,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	private function isAdmin(string $uid): bool {
		try {
			return \OCP\Server::get(\OCP\IGroupManager::class)->isAdmin($uid);
		} catch (\Throwable $e) {
			return false;
		}
	}

	/**
	 * An unexpected fault (a bug, not a wrong input): logged with all details, the person gets a
	 * readable sentence with a short hint at the fault, to pass on.
	 */
	private function internalError(\Throwable $e, string $what): JSONResponse {
		$this->logger->error('Fundus: ' . $what, ['exception' => $e]);
		$hint = mb_substr($e->getMessage(), 0, 160);
		return new JSONResponse(['error' => $this->l->t('An error occurred on the server (%s). The details are in the Nextcloud log.', [$hint !== '' ? $hint : get_class($e)])],
			Http::STATUS_INTERNAL_SERVER_ERROR);
	}

	/**
	 * The installed version on search and status answers: the app compares it with its own
	 * and reloads itself after an update, so an old page never talks to new server code.
	 */
	private function versioned(JSONResponse $r): JSONResponse {
		$r->addHeader('X-Fundus-Version', (string)$this->appManager->getAppVersion(Application::APP_ID));
		$r->addHeader('Cache-Control', 'no-store');
		return $r;
	}

	private function uid(): ?string {
		return $this->userSession->getUser()?->getUID();
	}

	#[NoAdminRequired]
	public function search(string $q = '', string $type = '', string $folder = '', string $tag = '',
		string $from = '', string $to = '', string $sort = 'score', int $offset = 0, int $limit = 30, string $children = '', string $afield = '', string $album = '', string $at = '',
		string $fav = '', string $binder = '', string $loose = '', int $near = 0, string $after = '', string $before = '', int $lead = 20, string $places = ''): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			$t0 = microtime(true);
			// binder, loose: the browsing view of the filing (1.2.7.12)
			$r = new JSONResponse($this->search->search($uid, compact('q', 'type', 'folder', 'tag', 'from', 'to', 'sort', 'offset', 'limit', 'children', 'afield', 'album', 'at', 'fav',
				'binder', 'loose', 'near', 'after', 'before', 'lead', 'places')));
			// time spent on the server (the app shows it when its hit count is tapped)
			$st = ['search;dur=' . round((microtime(true) - $t0) * 1000)];
			// Counts and sizes (n_…, kb_…) are taken before the access check – they would tell
			// how many documents of OTHER users match a word. Only admins get them (pentest 1.0.4.7).
			$counts = $this->isAdmin($uid);
			foreach ($this->search->timing as $k => $v) {
				$isCount = str_starts_with($k, 'n_') || str_starts_with($k, 'kb_');
				if ($isCount && !$counts) {
					continue;
				}
				$st[] = $isCount ? $k . ';desc="' . $v . '"' : $k . ';dur=' . $v;
			}
			$r->addHeader('Server-Timing', implode(', ', $st));
			$this->privacy->touch($uid);   // used: the private area stays open (1.2.7.86)
			return $this->versioned($r);
		} catch (\Throwable $e) {
			$this->logger->error('Fundus: search failed', ['exception' => $e]);
			return new JSONResponse(['error' => 'search failed'], Http::STATUS_INTERNAL_SERVER_ERROR);
		}
	}

	/**
	 * Which of the chosen entries (keys) are in the list of this search (list: its question as in search())? POST: up to 2 000 keys
	 * do not fit into an address. SearchService::inList.
	 */
	#[NoAdminRequired]
	public function searchHolds(string $list = '', array $keys = []): JSONResponse {
		parse_str($list, $q);
		$p = [];
		foreach (['q', 'type', 'folder', 'tag', 'from', 'to', 'sort', 'children', 'afield', 'album', 'fav', 'binder', 'loose'] as $k) {
			$p[$k] = is_string($q[$k] ?? null) ? $q[$k] : ($k === 'sort' ? 'score' : '');
		}
		$keys = array_slice(array_values(array_filter($keys, 'is_string')), 0, 2000);
		return $this->collectCall(fn ($uid) => ['in' => $this->search->inList($uid, $p, $keys)]);
	}

	#[NoAdminRequired]
	public function status(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return $this->versioned(new JSONResponse($this->status->status($uid)));
	}

	/** Queues all files of the current user again ("Re-read my files"). */
	#[NoAdminRequired]
	public function rescan(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		$this->queue->origin = 'button';
		return new JSONResponse(['queued' => $this->queue->enqueueUser($uid)]);
	}

	#[NoAdminRequired]
	public function getExcludes(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return new JSONResponse(['text' => $this->excludes->getText($uid), 'defaults' => ExcludeService::DEFAULTS]);
	}

	/**
	 * Saves the list, removes entries it now excludes and queues the user's files again, so
	 * files that are no longer excluded come (back) in. Unchanged files are skipped quickly.
	 */
	#[NoAdminRequired]
	public function setExcludes(string $text = ''): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			$old = $this->excludes->getText($uid);
			$this->excludes->setText($uid, $text);
			return new JSONResponse([
				// The page then tidies up step by step (cleanupExcludes) and shows the count.
				'total' => $this->status->status($uid)['docs'],
				// Only when a pattern was dropped can files come back in – then the page queues the user's files again.
				'relaxed' => $this->excludes->relaxes($old, $text),
			]);
		} catch (\Throwable $e) {
			return $this->internalError($e, 'saving the exclude list failed');
		}
	}

	/** One clean-up page after saving the list: checks up to 5 000 entries, removes excluded ones. */
	#[NoAdminRequired]
	public function cleanupExcludes(int $after = 0): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			return new JSONResponse($this->excludes->cleanupStep($uid, $after));
		} catch (\Throwable $e) {
			return $this->internalError($e, 'tidying up excluded entries failed');
		}
	}

	/** Search history (same on all devices): newest first. */
	#[NoAdminRequired]
	public function getHistory(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return $this->versioned(new JSONResponse(['items' => $this->history->get($uid)]));
	}

	/** Remembers a search term; the same term again moves to the top. */
	#[NoAdminRequired]
	public function addHistory(string $q = ''): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return new JSONResponse(['items' => $this->history->add($uid, $q)]);
	}

	/** Forgets one search term, or all of them (all=1). */
	#[NoAdminRequired]
	public function removeHistory(string $q = '', string $all = ''): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		if ($all === '1') {
			\OCP\Server::get(\OCA\Fundus\Service\LearnService::class)->clear($uid);   // what was learnt goes with it (1.1.9.3)
		}
		return new JSONResponse(['items' => $this->history->remove($uid, $all === '1' ? null : $q)]);
	}

	/** A file was opened for a few seconds after the search q (1.1.9.3): "Best match" learns from it. */
	#[NoAdminRequired]
	public function learn(int $fileId = 0, string $q = ''): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		\OCP\Server::get(\OCA\Fundus\Service\LearnService::class)->record($uid, $fileId, mb_substr($q, 0, 300));
		return new JSONResponse(['ok' => true]);
	}

	/** Public link to one file: read only, no password, valid for $days (0: the user's default). */
	#[NoAdminRequired]
	public function publicLink(int $fileId = 0, int $days = 0): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			return new JSONResponse($this->publicLinks->link($uid, $fileId, $days));
		} catch (\OCP\Files\NotFoundException $e) {
			return new JSONResponse(['error' => 'not found'], Http::STATUS_NOT_FOUND);
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: public link failed', ['exception' => $e]);
			$msg = $e instanceof \OCP\Share\Exceptions\GenericShareException ? $e->getHint() : $e->getMessage();
			return new JSONResponse(['error' => $msg], Http::STATUS_UNPROCESSABLE_ENTITY);
		}
	}

	/** How long public links stay valid: the last choice, the choices, the admin's limit (1.1.8.19). */
	#[NoAdminRequired]
	public function linkDays(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return new JSONResponse($this->publicLinks->settings($uid));
	}

	/** Time of the last change to the files (ms), and the mark of the user's filing (1.3.6.44); the lists ask for it and refresh when it moves. */
	#[NoAdminRequired]
	public function changed(): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		return new JSONResponse(['t' => $this->collector->changedAt(), 'f' => \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->stateMark($uid)]);
	}

	// ------------------------------------------------------------------------- collecting

	/** Runs $fn for the signed-in user; a usable error message comes back as 422. */
	private function collectCall(callable $fn): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			return new JSONResponse($fn($uid));
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], Http::STATUS_UNPROCESSABLE_ENTITY);
		} catch (\Throwable $e) {
			return $this->internalError($e, 'collecting failed');
		}
	}

	/** As collectCall(), for everything that reads or changes a filing: only for who has it switched on (FilingSwitch, rule 4). */
	private function filingCall(callable $fn): JSONResponse {
		return $this->collectCall(fn ($uid) => \OCA\Fundus\Service\FilingSwitch::on($uid) ? $fn($uid)
			: throw new \InvalidArgumentException($this->l->t('The filing is switched off. You can switch it on in the personal settings of Fundus.')));
	}

	/** Filing (experimental), on or off (FilingSwitch). */
	#[NoAdminRequired]
	public function switchFiling(bool $on = false): JSONResponse {
		return $this->collectCall(function ($uid) use ($on) {
			\OCA\Fundus\Service\FilingSwitch::set($uid, $on);
			return ['on' => $on];
		});
	}

	// ------------------------------------------------------------------ mail accounts (1.1.1.120)

	private function mailCall(callable $fn): JSONResponse {
		return $this->collectCall(function ($uid) use ($fn) {
			$mail = \OCP\Server::get(\OCA\Fundus\Service\MailService::class);
			if (!$mail->allowed()) {
				throw new \InvalidArgumentException('mail not allowed');
			}
			try {
				return $fn($uid, $mail);
			} catch (\OCA\Fundus\Service\Imap\ImapException $e) {
				// the mail server's own words: wrong password, unknown server …
				throw new \InvalidArgumentException('imap ' . $e->kind . ': ' . $e->getMessage());
			}
		});
	}

	#[NoAdminRequired]
	public function mailAccounts(): JSONResponse {
		return $this->mailCall(fn ($uid, $mail) => ['accounts' => $mail->accounts($uid)]);
	}

	#[NoAdminRequired]
	public function saveMailAccount(): JSONResponse {
		$p = array_intersect_key($this->request->getParams(), array_flip(['id', 'label', 'host', 'port', 'security', 'username', 'password', 'folders', 'enabled', 'spam', 'days']));
		return $this->mailCall(function ($uid, $mail) use ($p) {
			$a = $mail->saveAccount($uid, $p);
			return ['account' => $a, 'accounts' => $mail->accounts($uid)];
		});
	}

	#[NoAdminRequired]
	public function deleteMailAccount(int $id = 0): JSONResponse {
		return $this->mailCall(function ($uid, $mail) use ($id) {
			$mail->deleteAccount($uid, $id);
			return ['accounts' => $mail->accounts($uid)];
		});
	}

	#[NoAdminRequired]
	public function testMailAccount(): JSONResponse {
		$p = array_intersect_key($this->request->getParams(), array_flip(['id', 'host', 'port', 'security', 'username', 'password']));
		return $this->mailCall(fn ($uid, $mail) => $mail->test($uid, $p));
	}

	/** Moves one mail into its account's spam folder (1.1.2.26). */
	#[NoAdminRequired]
	public function spamMail(int $id = 0): JSONResponse {
		return $this->mailCall(fn ($uid, $mail) => $mail->toSpam($uid, $id));
	}

	/** Deletes one mail: into the mail server's trash, out of the index (1.1.2.23). */
	#[NoAdminRequired]
	public function deleteMail(int $id = 0): JSONResponse {
		return $this->mailCall(fn ($uid, $mail) => $mail->trash($uid, $id));
	}

	/** One mail for display, fetched from the mail server now (only the user's own). */
	#[NoAdminRequired]
	public function mailMessage(int $id = 0): JSONResponse {
		return $this->mailCall(fn ($uid, $mail) => $mail->message($uid, $id));
	}

	/**
	 * One attachment of a mail as a download (1.1.1.124), fetched from the mail server now. A plain
	 * link (the browser's own download), so no request token; only the user's own mails.
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function mailAttachment(int $id = 0, string $part = '', int $inline = 0, int $view = 0): Http\Response {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			$mail = \OCP\Server::get(\OCA\Fundus\Service\MailService::class);
			if (!$mail->allowed()) {
				return new JSONResponse(['error' => 'mail not allowed'], Http::STATUS_FORBIDDEN);
			}
			$f = $mail->attachment($uid, $id, $part);
		} catch (\InvalidArgumentException|\OCA\Fundus\Service\Imap\ImapException $e) {
			return new JSONResponse(['error' => $e->getMessage()], Http::STATUS_NOT_FOUND);
		} catch (\Throwable $e) {
			return $this->internalError($e, 'attachment failed');
		}
		$name = trim((string)preg_replace('/[\x00-\x1f\x7f\/\\\\"]+/', '_', $f['name'])) ?: 'attachment';
		$type = strtolower($f['type']);
		// PDFs and pictures open in the browser (1.1.1.128, Jo): the type also from the name – mail
		// programs often send application/octet-stream
		$ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		$byExt = ['pdf' => 'application/pdf', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif', 'webp' => 'image/webp'];
		if (($type === 'application/octet-stream' || $type === '') && isset($byExt[$ext])) {
			$type = $byExt[$ext];
		}
		// never shown inside the page: HTML, pictures with scripts and the like only as a file
		if (!preg_match('#^[a-z0-9.+-]+/[a-z0-9.+-]+$#', $type) || preg_match('#html|xml|svg|javascript#', $type)) {
			$type = 'application/octet-stream';
		}
		$ascii = (string)preg_replace('/[^\x20-\x7e]/', '_', $name);
		// a picture inside the mail's HTML (1.1.1.125): shown, not downloaded – plain pictures only
		$show = ($inline === 1 || $view === 1) && preg_match('#^image/(png|jpe?g|gif|webp|bmp)$#', $type)
			|| $view === 1 && $type === 'application/pdf';
		$r = new Http\DataDisplayResponse($f['data'], Http::STATUS_OK, [
			'Content-Type' => $type,
			'Content-Disposition' => ($show ? 'inline' : 'attachment') . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name),
			'X-Content-Type-Options' => 'nosniff',
			'Cache-Control' => 'private, no-store',
		]);
		$r->setContentSecurityPolicy(new Http\ContentSecurityPolicy());
		return $r;
	}

	/** A picture from the internet in a mail, fetched by the server (1.1.1.125); only signed addresses. */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function mailImage(string $u = '', string $s = ''): Http\Response {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			$mail = \OCP\Server::get(\OCA\Fundus\Service\MailService::class);
			if (!$mail->allowed()) {
				return new JSONResponse([], Http::STATUS_FORBIDDEN);
			}
			$f = $mail->remoteImage($uid, $u, $s);
		} catch (\Throwable $e) {
			return new JSONResponse([], Http::STATUS_NOT_FOUND);   // a missing picture is no error worth a log line
		}
		$r = new Http\DataDisplayResponse($f['data'], Http::STATUS_OK, [
			'Content-Type' => $f['type'],
			'X-Content-Type-Options' => 'nosniff',
			'Cache-Control' => 'private, max-age=86400',
		]);
		$r->setContentSecurityPolicy(new Http\ContentSecurityPolicy());
		return $r;
	}

	/** The filter saved as default (1.1.2.75): what "Reset" brings back; clear=1 forgets it. */
	#[NoAdminRequired]
	public function setFilterDefault(): JSONResponse {
		$uid = $this->userSession->getUser()?->getUID();
		if ($uid === null) {
			return new JSONResponse(['error' => 'not signed in'], 401);
		}
		$fd = \OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class);
		if ($this->request->getParam('clear')) {
			return new JSONResponse(['default' => $fd->set($uid, null)]);
		}
		$v = [];
		foreach (['type', 'folder', 'sort', 'afield', 'fav'] as $k) {
			$v[$k] = (string)$this->request->getParam($k, '');
		}
		return new JSONResponse(['default' => $fd->set($uid, $v)]);
	}

	/** The look chosen in the app, for the window of Fundus+ (1.3.3.24). */
	#[NoAdminRequired]
	public function setLook(): JSONResponse {
		$uid = $this->userSession->getUser()?->getUID();
		if ($uid === null) {
			return new JSONResponse(['error' => 'not signed in'], 401);
		}
		$ok = \OCP\Server::get(\OCA\Fundus\Service\LookChoice::class)->set($uid, (string)$this->request->getParam('system', ''),
			['theme' => (string)$this->request->getParam('theme', ''), 'design' => (string)$this->request->getParam('design', '')], (bool)$this->request->getParam('first', ''));
		return new JSONResponse(['ok' => $ok]);
	}

	/** The saved filters (1.1.2.82): the whole list, in its order (adding, replacing, deleting). */
	#[NoAdminRequired]
	public function setFilterPresets(): JSONResponse {
		$uid = $this->userSession->getUser()?->getUID();
		if ($uid === null) {
			return new JSONResponse(['error' => 'not signed in'], 401);
		}
		$list = $this->request->getParam('presets', []);
		if (is_string($list)) {
			$list = json_decode($list, true);
		}
		$fd = \OCP\Server::get(\OCA\Fundus\Service\FilterDefault::class);
		return new JSONResponse(['presets' => $fd->setPresets($uid, is_array($list) ? $list : [])]);
	}

	/** Mail settings of this user (1.1.1.125): pictures from the internet without asking. */
	#[NoAdminRequired]
	public function setMailPrefs(): JSONResponse {
		$images = $this->request->getParam('images', null);
		$view = $this->request->getParam('view', null);
		$del = $this->request->getParam('delete', null);
		return $this->mailCall(function ($uid, $mail) use ($images, $view, $del) {
			if ($del !== null) {
				$mail->setDeleteAllowed($uid, filter_var($del, FILTER_VALIDATE_BOOLEAN));   // 1.1.2.23
			}
			if ($images !== null) {
				$mail->setImagesAuto($uid, filter_var($images, FILTER_VALIDATE_BOOLEAN));
			}
			if ($view !== null) {
				$mail->setView($uid, (string)$view);   // HTML or text first (1.1.1.131)
			}
			return ['images' => $mail->imagesAuto($uid), 'view' => $mail->view($uid), 'delete' => $mail->deleteAllowed($uid)];
		});
	}

	/**
	 * A folder of one's own to delete by a swipe (1.2.3.34, Jo): only when it is empty – else a
	 * message. check=1 only asks (empty / not); without it the empty folder goes into Nextcloud's
	 * trash bin. Folders shared by someone else are never touched.
	 */
	#[NoAdminRequired]
	public function folderDelete(string $path = '', string $check = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($path, $check) {
			$path = '/' . trim($path, '/');
			if ($path === '/') {
				throw new \InvalidArgumentException('not a folder');
			}
			$node = $this->root->getUserFolder($uid)->get(ltrim($path, '/'));
			if (!$node instanceof \OCP\Files\Folder) {
				throw new \InvalidArgumentException('not a folder');
			}
			$owner = $node->getOwner();
			if (($owner !== null && $owner->getUID() !== $uid) || !$node->isDeletable()) {
				throw new \InvalidArgumentException('not yours');
			}
			$empty = $node->getDirectoryListing() === [];
			if ($check === '1') {
				return ['empty' => $empty];
			}
			if (!$empty) {
				throw new \InvalidArgumentException('not empty');
			}
			$node->delete();
			return ['ok' => true];
		});
	}

	/** Before a selection is deleted (1.3.5.13): the files in its folders, and whether there is a trash bin. */
	#[NoAdminRequired]
	public function deleteLook(): JSONResponse {
		$f = $this->request->getParam('folders', []);
		return $this->collectCall(function ($uid) use ($f) {
			$r = \OCP\Server::get(\OCA\Fundus\Service\BulkService::class)->look($uid, is_array($f) ? array_map('strval', $f) : []);
			return ['files' => (object)$r['files']] + $r;
		});
	}

	/** Deletes a selection (rules in BulkService): what is done, what could not be, how many are left for the next call. */
	#[NoAdminRequired]
	public function deleteMany(): JSONResponse {
		$items = $this->request->getParam('items', []);
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BulkService::class)->delete($uid, is_array($items) ? $items : []));
	}

	/** What a selection has in common (1.3.5.13): for its dialogs "Properties" and "File". */
	#[NoAdminRequired]
	public function bulkCommon(): JSONResponse {
		$ids = $this->request->getParam('ids', []);
		$f = $this->request->getParam('folders', []);
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BulkService::class)
			->common($uid, is_array($ids) ? $ids : [], is_array($f) ? array_map('strval', $f) : []));
	}

	/** Changes the properties of a selection: what is done; the rest is asked for again. */
	#[NoAdminRequired]
	public function bulkChange(): JSONResponse {
		$ids = $this->request->getParam('ids', []);
		$c = $this->request->getParam('change', []);
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BulkService::class)
			->change($uid, is_array($ids) ? $ids : [], is_array($c) ? $c : []));
	}

	/** Folders collected into lately; page = web pages can be saved on this server. */
	#[NoAdminRequired]
	public function collectFolders(): JSONResponse {
		return $this->collectCall(fn ($uid) => ['folders' => $this->collector->folders($uid), 'base' => CollectService::BASE,
			'page' => $this->collector->pageAvailable()]);
	}

	/** Forgets one folder of the list of folders collected into lately, or all of them (all=1) (1.2.3.30). */
	#[NoAdminRequired]
	public function collectFoldersRemove(string $path = '', string $all = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => ['folders' => $this->collector->forget($uid, $all === '1' ? null : $path)]);
	}

	/** One clip: note, link, marked text, web page (main content or whole) or an uploaded document. */
	#[NoAdminRequired]
	public function collect(string $folder = '', string $kind = '', string $title = '', string $url = '', string $text = '',
		string $note = '', string $tags = '', string $html = '', string $name = ''): JSONResponse {
		// Built here: an arrow function only takes over variables it names itself – compact() inside it saw none.
		$in = compact('folder', 'kind', 'title', 'url', 'text', 'note', 'tags', 'html', 'name');
		// md: the text is Markdown already (written in MiniMark); file: the name of a document converted into a clip.
		// Read like 'pasted' (no typed parameter: the app sends md as a number, a typed string parameter answers 400).
		$in['md'] = (bool)$this->request->getParam('md', false);
		$file = $this->request->getParam('file', '');
		$in['file'] = is_string($file) ? $file : '';
		// its own main heading as MiniMark reported it on converting (1.2.3.5)
		$docTitle = $this->request->getParam('docTitle', '');
		$in['docTitle'] = is_string($docTitle) ? mb_substr($docTitle, 0, 500) : '';
		// further pages of the article, as the browser loaded them: [{url, html}]
		$pages = $this->request->getParam('pages', []);
		$in['pages'] = is_array($pages) ? array_slice($pages, 0, 10) : [];
		$tab = $this->request->getParam('tabTitle', '');   // the page's title in the browser (1.3.5.5)
		$in['tabTitle'] = is_string($tab) ? mb_substr($tab, 0, 500) : '';
		$in['pasted'] = (bool)$this->request->getParam('pasted', false);   // content from the clipboard
		// the name is taken (1.2.6.44): the content kept on the server, and what to do – overwrite / keep
		$stash = $this->request->getParam('stash', '');
		$in['stash'] = is_string($stash) ? $stash : '';
		$mode = $this->request->getParam('onExists', '');
		$in['onExists'] = in_array($mode, ['overwrite', 'keep'], true) ? $mode : '';
		$zone = $this->request->getParam('zone', '');   // the device's time zone (atZone)
		return $this->collectCall(function ($uid) use ($in, $zone) {
			$this->collector->atZone($uid, is_string($zone) ? $zone : '');
			return $this->collector->collect($uid, $in);
		});
	}

	/** The title a clip would get, for the empty title field (1.3.6.11): THE TITLE BEFORE SAVING in CollectService. Writes nothing. */
	#[NoAdminRequired]
	public function collectTitle(string $kind = '', string $url = '', string $html = '', string $text = '', string $tabTitle = ''): JSONResponse {
		$in = compact('kind', 'url', 'html', 'text', 'tabTitle') + ['pasted' => (bool)$this->request->getParam('pasted', false)];
		return $this->collectCall(fn ($uid) => ['title' => mb_substr($this->collector->titleFor($in), 0, 250)]);
	}

	/** One mail as a clip, its attachments as files beside it (1.3.5.17). The rules: A MAIL AS A CLIP in CollectService. */
	#[NoAdminRequired]
	public function collectMail(int $id = 0, string $folder = '', string $title = '', string $tags = '', string $note = '', string $onExists = ''): JSONResponse {
		$in = compact('folder', 'title', 'tags', 'note');
		$in['pictures'] = (bool)$this->request->getParam('pictures', false);   // those from the internet, too
		$in['onExists'] = in_array($onExists, ['overwrite', 'keep'], true) ? $onExists : '';
		$zone = $this->request->getParam('zone', '');
		return $this->mailCall(function ($uid, $mail) use ($id, $in, $zone) {
			$this->collector->atZone($uid, is_string($zone) ? $zone : '');
			return $this->collector->collectMail($uid, $mail, $id, $in);
		});
	}

	/** The web address each of these mails begins with (1.3.6.2): the collect dialog suggests the folder by it. Rule 5 in MailText. */
	#[NoAdminRequired]
	public function collectMailUrls(string $ids = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => ['urls' => $this->collector->mailUrls($uid, array_slice(array_map('intval', explode(',', $ids)), 0, 200))]);
	}

	/** A photo the browser cannot read (base64): upright, smaller, its date and place (collect: Photos). */
	#[NoAdminRequired]
	public function collectPhoto(string $data = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => $this->collector->photo((string)base64_decode($data, true)));
	}

	/** Free file name in a folder for an upload (written by the browser via WebDAV). */
	#[NoAdminRequired]
	public function collectTarget(string $folder = '', string $name = '', string $mode = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => $this->collector->target($uid, $folder, $name, in_array($mode, ['overwrite', 'keep'], true) ? $mode : ''));
	}

	/**
	 * Does the file with this id still exist for the user (deleted = in the trash bin or gone)? With its
	 * current place (path, name): moved meanwhile, the index takes the new place over at once (1.0.4.21);
	 * gone, the user's own entry leaves the index, so the list drops it.
	 */
	#[NoAdminRequired]
	public function exists(int $id = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($id) {
			if (\OCA\Fundus\Service\MailService::isMail($id)) {
				return ['exists' => true];   // a mail (1.1.1.120): opening it asks the mail server
			}
			$home = $this->root->getUserFolder($uid);
			$node = $id > 0 ? ($home->getById($id)[0] ?? null) : null;
			if ($node === null) {
				try {
					$store = \OCP\Server::get(\OCA\Fundus\Service\IndexStore::class);
					$doc = $id > 0 ? $store->getDoc($id) : null;
					if ($doc !== null && (string)$doc['owner'] === $uid) {
						$store->removeDoc($id);
						$store->markChanged();
					}
				} catch (\Throwable $e) {
					// the next run cleans up
				}
				return ['exists' => false];
			}
			try {
				\OCP\Server::get(\OCA\Fundus\Service\Indexer::class)->recordMove($node, $uid);
			} catch (\Throwable $e) {
				// the next run takes it over
			}
			$path = $home->getRelativePath($node->getPath());
			// etag (1.1.2.45): the app sees that an open file was changed on the server
			return ['exists' => true, 'path' => (string)$path, 'name' => $node->getName(), 'etag' => (string)$node->getEtag(), 'mtime' => (int)$node->getMTime()];
		});
	}

	/** A picture from the web, fetched by the server, for the browser to convert (WebP …). */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function collectImage(string $url = '', string $page = '', string $long = ''): Http\Response {
		$user = $this->userSession->getUser();
		try {
			if ($user === null) {
				throw new \RuntimeException('signed out');
			}
			[$bytes, $mime] = $this->collector->webImage($url, $page, $long === '1');
		} catch (\Throwable $e) {
			return new Http\Response(in_array($e->getCode(), [413, 504], true) ? $e->getCode() : Http::STATUS_NOT_FOUND);
		}
		$r = new Http\DataDisplayResponse($bytes, Http::STATUS_OK, ['Content-Type' => $mime]);
		$r->cacheFor(3600, false, true);
		return $r;
	}

	/** Pictures the browser converted: into the clip in place of their web addresses. */
	#[NoAdminRequired]
	public function collectEmbed(int $fileId = 0, bool $last = true, string $part = ''): JSONResponse {
		$items = $this->request->getParam('items', []);
		return $this->collectCall(fn ($uid) => $this->collector->embedWeb($uid, $fileId, is_array($items) ? array_slice($items, 0, 200) : [], $last, $part));
	}

	/** Pictures that were too slow or too large before, loaded with more time; the dialog does not wait for the answer. */
	#[NoAdminRequired]
	public function collectLate(int $fileId = 0, string $page = ''): JSONResponse {
		$urls = $this->request->getParam('urls', []);
		return $this->collectCall(fn ($uid) => $this->collector->late($uid, $fileId, is_array($urls) ? $urls : [], $page));
	}

	/** Properties of a Markdown file (front matter): source, author, created, tags. */
	#[NoAdminRequired]
	public function getProps(int $id = 0): JSONResponse {
		return $this->collectCall(fn ($uid) => $this->hiddenFile($uid, $id) ? throw new \InvalidArgumentException('not found') : $this->props->read($uid, $id));
	}

	/** New tags for a Markdown file; mtime: the state the panel showed (changed meanwhile: refused). */
	#[NoAdminRequired]
	public function setTags(int $id = 0, int $mtime = 0): JSONResponse {
		$tags = $this->request->getParam('tags', []);
		return $this->collectCall(fn ($uid) => $this->props->setTags($uid, $id, is_array($tags) ? array_slice($tags, 0, 100) : [], $mtime));
	}

	/** An entry's type, sender, subject and tags for the properties dialog (1.2.6.55). */
	#[NoAdminRequired]
	public function getClass(int $id = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($id) {
			if ($this->hiddenFile($uid, $id)) {
				throw new \InvalidArgumentException('not found');
			}
			$r = \OCP\Server::get(\OCA\Fundus\Service\ClassService::class)->info($uid, $id);
			// the private area (1.2.7.86): the switch in the properties – private by a mark or by its folder
			if (is_array($r)) {
				$path = $this->pathOf($uid, $id);
				$r['private'] = ['on' => $this->privacy->on($uid), 'marked' => isset($this->privacy->marked($uid)[$id]),
					'folder' => $path !== null && $this->privacy->inFolders($uid, $path)];
			}
			return $r;
		});
	}

	/** One field of it set (value) or handed back to recognition (reset). */
	#[NoAdminRequired]
	public function setClass(int $id = 0, string $field = ''): JSONResponse {
		$reset = (bool)$this->request->getParam('reset', false);
		$value = $this->request->getParam('value', '');
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\ClassService::class)->set($uid, $id, $field, $reset ? null : $value));
	}

	/** "Also the other entries of this sender" (the type). */
	#[NoAdminRequired]
	public function setClassSame(int $id = 0, string $field = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($id, $field) {
			$ids = \OCP\Server::get(\OCA\Fundus\Service\ClassService::class)->applySame($uid, $id, $field);
			return ['n' => count($ids), 'ids' => $ids];
		});
	}

	/** The user's filing binders for the editor (1.2.7.1). */
	#[NoAdminRequired]
	public function getBinders(bool $light = false, bool $quick = false): JSONResponse {
		// light (the pickers, 1.2.7.3): the tree and the ones used lately, without counting documents
		// quick: the tree with what is counted already
		return $this->filingCall(function ($uid) use ($light, $quick) {
			$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			return $light ? ['nodes' => $b->pickTree($uid), 'recent' => $b->recent($uid)] : $b->info($uid, $quick);
		});
	}

	/**
	 * A change to them: op add (parent, name), set (id, name and/or rules), del (id), move (id, parent), merge (id,
	 * into), terms (id: how many each line of its rules catches, 1.3.6.38), adopt (keys: the chosen part
	 * of the proposal). The answer: the tree anew, and the new node's id after add.
	 */
	#[NoAdminRequired]
	public function setBinders(string $op = '', int $id = 0, int $parent = 0): JSONResponse {
		$name = $this->request->getParam('name', null);
		$rules = $this->request->getParam('rules', null);
		return $this->filingCall(function ($uid) use ($op, $id, $parent, $name, $rules) {
			$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			$extra = [];
			if ($op === 'add') {
				$extra += $b->addTab($uid, $parent, is_string($name) ? $name : '');   // also below a tab that made itself (FIRM TABS in BinderTwins)
			} elseif ($op === 'set') {
				$was = $this->request->getParam('was', null);   // the rules as the page knew them: only what was changed there is stored
				$b->set($uid, $id, is_string($name) ? $name : null, is_array($rules) ? $rules : null, is_array($was) ? $was : null);
			} elseif ($op === 'del') {
				$extra['gone'] = $b->emptyNode($uid, $id, true);   // one door with the filing in the app (BinderBack)
				$extra['n'] = $extra['gone']['tabs'] + 1;
			} elseif ($op === 'move') {
				$b->move($uid, $id, $parent);
			} elseif ($op === 'merge') {
				$b->merge($uid, $id, (int)$this->request->getParam('into', 0));
			} elseif ($op === 'resetinfo') {
				return $b->resetInfo($uid);
			} elseif ($op === 'reset') {
				$extra['gone'] = $b->resetAll($uid);
			} elseif ($op === 'base') {
				// the template this account takes its proposals from, and a company's own addresses (1.3.1.8)
				$base = $this->request->getParam('base', null);
				return \OCA\Fundus\Service\BinderTemplate::choose($uid, is_string($base) ? $base : null, $this->request->getParam('own', null));
			} elseif ($op === 'terms') {
				$of = $this->request->getParam('rules', null);   // a proposal's: not kept yet
				return ['terms' => $b->lineCounts($uid, $id, is_array($of) ? $of : null)];
			} elseif ($op === 'never') {
				if ($this->privacy->hides($uid)) {
					throw new \InvalidArgumentException($this->l->t('Unlock the private area first.'));   // 1.2.7.94
				}
				$b->setNever($uid, $this->request->getParam('folders', []));   // 1.2.7.41: folders never filed, the user's own
			} elseif ($op === 'export') {
				// the structure as a file (1.2.7.55)
				return $b->exportNodes($uid, (string)$this->appManager->getAppVersion('fundus'));
			} elseif ($op === 'import') {
				$extra['imported'] = $b->importNodes($uid, (string)$this->request->getParam('json', ''));
			} elseif ($op === 'adopt') {
				$keys = $this->request->getParam('keys', []);
				$extra['n'] = $b->adopt($uid, is_array($keys) ? array_slice($keys, 0, 500) : []);
			} else {
				throw new \InvalidArgumentException('op');
			}
			// saved, nothing counted (1.3.6.41): the page has done it already and asks for the numbers when nobody changes anything (src/js/ask/07-nowait.js)
			if ($this->request->getParam('quick', false) === true && in_array($op, ['add', 'set', 'del', 'move', 'merge'], true)) {
				return ['ok' => true] + $extra;
			}
			// the whole filing replaced (import, proposal taken over): answered at once, the numbers asked for afterwards
			// (1.2.7.71, Jo: importing hung – working out every binder anew took longer than the request may)
			return $b->info($uid, in_array($op, ['import', 'adopt'], true)) + $extra;
		});
	}

	/** "Do not show again" at the hint that Fundus can propose filing binders (1.3.1.6). */
	#[NoAdminRequired]
	public function filingOfferOff(): JSONResponse {
		return $this->filingCall(function ($uid) {
			\OCA\Fundus\Service\BinderTemplate::offerOff($uid);
			return ['ok' => true];
		});
	}

	/** The browsing view of the filing (1.2.7.12): a node's way and its tabs with their numbers; id 0: the top. work: also count, if it has to be (1.3.6.42). */
	#[NoAdminRequired]
	public function browseBinders(int $id = 0, string $quick = '', string $work = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->browse($uid, $id, $quick === '1', $work === '1'));
	}

	/**
	 * The proposal as a draft (1.2.7.6): op eval – counts, a row's documents (want, loose, q, offset);
	 * op adopt – the draft taken over (keys: the rows ticked; replace: in place of the present filing). draft and moves as BinderService::draftNodes().
	 */
	#[NoAdminRequired]
	public function binderDraft(string $op = 'eval', string $want = '', bool $loose = false, string $q = '', int $offset = 0, bool $replace = false): JSONResponse {
		$draft = $this->request->getParam('draft', []);
		$moves = $this->request->getParam('moves', []);
		$keys = $this->request->getParam('keys', []);
		return $this->filingCall(function ($uid) use ($op, $want, $loose, $q, $offset, $draft, $moves, $keys, $replace) {
			$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			$draft = is_array($draft) ? $draft : [];
			$moves = is_array($moves) ? $moves : [];
			if ($op === 'adopt') {
				$n = $b->adoptDraft($uid, $draft, $moves, is_array($keys) ? array_slice($keys, 0, 2000) : [], $replace);
				return $b->info($uid, true) + ['n' => $n];   // answered at once, the numbers afterwards (1.2.7.71)
			}
			return $b->draftEval($uid, $draft, $moves, $want, $loose, $q, $offset);
		});
	}

	/** Fundus' proposal for the user's filing, measured on his documents (1.2.7.1). */
	#[NoAdminRequired]
	public function getBinderProposal(): JSONResponse {
		return $this->filingCall(fn ($uid) => ['items' => \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->proposal($uid)]
			+ \OCA\Fundus\Service\BinderTemplate::chosen($uid));
	}

	/** Where a document stands in the user's filing binders, and the tree to choose from. */
	#[NoAdminRequired]
	public function getBinderDoc(int $id = 0): JSONResponse {
		return $this->filingCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->forDoc($uid, $id));
	}

	/**
	 * Filing by hand (1.2.7.3): documents (ids) or a folder's documents (folder, sub: with its subfolders) into a
	 * binder (binder id, or binderName – made when new) and a tab below it (tab: "B-XY123 › Werkstatt", the missing
	 * ones made). move: out of the places they had; future: the folder becomes a rule (documents to come follow);
	 * from: one document moved out of that place. preview: only how many and where they stand.
	 */
	#[NoAdminRequired]
	public function fileBinders(int $binder = 0, string $binderName = '', string $tab = '', string $folder = '', bool $sub = true,
		bool $move = false, bool $future = false, int $from = 0, bool $preview = false): JSONResponse {
		$ids = $this->request->getParam('ids', []);
		return $this->filingCall(function ($uid) use ($binder, $binderName, $tab, $folder, $sub, $move, $future, $from, $preview, $ids) {
			$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			$fd = null;
			if ($folder !== '') {
				$fd = $b->folderDocs($uid, $folder, $sub);
				if ($preview) {
					unset($fd['ids']);
					return $fd;
				}
				$ids = $fd['ids'];
			}
			$ids = is_array($ids) ? array_slice(array_map('intval', $ids), 0, 20000) : [];
			$node = $b->target($uid, $binder, $binderName, $tab);
			if ($from !== 0 && count($ids) === 1) {
				$r = $b->step($uid, fn () => $b->place($uid, $ids[0], $node, true, $from), $ids);
				return $r + ['n' => 1, 'node' => $node];
			}
			$r = $b->step($uid, fn () => $b->placeMany($uid, $ids, $node, $move, $future && $fd !== null ? $fd['folder'] : ''), $ids);
			if (count($ids) === 1) {
				$r += $b->forDoc($uid, $ids[0]);
			}
			return $r;
		});
	}

	/**
	 * Filing by example (1.3.6.7, BinderAlike). op: file – one paper into a node, its fellows follow (marks, in, out, made; token: a step corrected);
	 * differ – what tells it from the papers of another node (a, b; whole: all belong here); undo; read – its lines for the marker; count – how
	 * many these marks hold for; empty, delete – a binder or tab (whole: only what would happen), inbox – entries (ids) back into the inbox; stacks – the inbox (or node) laid on stacks; same – the tabs of another node made below this one.
	 */
	#[NoAdminRequired]
	public function alikeBinders(string $op = '', int $id = 0, int $node = 0, int $other = 0, string $token = '', string $a = '', string $b = '', bool $whole = false): JSONResponse {
		$list = function (string $k): array {
			$v = $this->request->getParam($k, []);
			return is_array($v) ? array_slice($v, 0, 2000) : [];
		};
		return $this->filingCall(function ($uid) use ($op, $id, $node, $other, $token, $a, $b, $whole, $list) {
			$s = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			$levels = is_array($this->request->getParam('levels')) ? $list('levels') : null;   // none sent: the order stays as it is
			$do = fn () => match ($op) {
				'file' => $s->fileAlike($uid, $id, $node, ['token' => $token, 'marks' => $list('marks'), 'plus' => $list('plus'), 'also' => $list('also'), 'in' => $list('in'), 'out' => $list('out'), 'made' => $list('made'), 'levels' => $levels]),
				'differ' => $s->differ($uid, $id, $node, $other, $a, $b, $whole, $token, array_map('intval', $list('made')), $levels),
				'undo' => $s->undoAlike($uid, $token),
				'empty', 'delete' => $s->emptyNode($uid, $node, $op === 'delete', $whole),
				'inbox' => $s->toInbox($uid, $list('ids')),
				'read' => $s->readFor($uid, $id),
				'count' => $s->countAlike($uid, $id, $list('marks'), $list('also')),
				'words' => ['find' => $find = $s->joinedFor($uid, $id, $a), 'words' => $find !== '' ? [] : $s->wordsOn($uid, $id, $list('words'))],
				'stacks' => $s->stacks($uid, $node),
				// the order inside a binder (BinderOrder)
				'guess' => $s->guessLevel($uid, $id, $a, $b, $whole),
				'home' => ['names' => $s->household($uid, $a)],
				'along' => $s->takeAlong($uid, $id, $list('ids')),
				'why' => $s->why($uid, $id),
				'order' => $s->orderFor($uid, $id, $node),
				'sorted' => $s->sorted($uid, $node, $list('levels'), $id),
				'arrange' => $s->arrange($uid, $id, $node, $list('levels'), $token),
				'level' => $s->renameLevel($uid, $a, $b),
				'newlevel' => $s->addLevel($uid, $a, $b, $list('words'), (string)$this->request->getParam('label', '')),
				'levelkind' => $s->levelKind($uid, $a, $b),
				'names' => $s->levelNames($uid, $a, $list('words'), $list('away')),
				'known' => $s->namesFor($uid, $a, $b, $whole),   // whole: counted anew
				'also' => $s->levelAlso($uid, $a, $b, $list('words'), $list('away')),
				'beside' => $s->besideTab($uid, $node),
				'tab' => $s->renameTab($uid, $node, $a),
				'same' => ['made' => $s->sameTabs($uid, $node, $other), 'nodes' => $s->tree($uid)],
				default => throw new \InvalidArgumentException('op'),
			};
			if (in_array($op, ['file', 'arrange'], true)) {
				$run = $do;
				$do = fn () => $s->withLeft($uid, $id, $run);
			}
			// what changes where papers lie is told to the lists (JUST FILED in BinderService)
			return in_array($op, ['file', 'differ', 'undo', 'inbox', 'arrange', 'along'], true) || (in_array($op, ['empty', 'delete'], true) && !$whole) ? $s->step($uid, $do, $op === 'arrange' ? [$id] : ($op === 'along' ? array_map('intval', $list('ids')) : [])) : $do();
		});
	}

	/** Put into a binder (on) or taken out of it, by hand. */
	#[NoAdminRequired]
	public function setBinderDoc(int $id = 0, int $binder = 0, bool $on = true, int $from = 0): JSONResponse {
		return $this->filingCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->place($uid, $id, $binder, $on, $from));
	}

	/** Whether an entry is pinned (the viewer's pin, when it was not opened from the list). */
	#[NoAdminRequired]
	public function getPin(int $id = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($id) {
			$rev = \OCA\Fundus\Service\PinService::rev();   // before reading (PinService::rev)
			return ['pinned' => $this->pins->isPinned($uid, $id), 'rev' => $rev];
		});
	}

	/** Pins or unpins an entry (only in Fundus, for this user). */
	#[NoAdminRequired]
	public function setPin(int $id = 0): JSONResponse {
		$on = (bool)$this->request->getParam('on', false);
		return $this->collectCall(fn ($uid) => $this->pins->set($uid, $id, $on));
	}

	/** Many entries in or out of the favourites (1.3.5.13). */
	#[NoAdminRequired]
	public function setPins(): JSONResponse {
		$on = (bool)$this->request->getParam('on', false);
		$ids = $this->request->getParam('ids', []);
		return $this->collectCall(fn ($uid) => $this->pins->setMany($uid, is_array($ids) ? array_slice($ids, 0, 20000) : [], $on));
	}

	/**
	 * The admin's internet switches (Administration settings → Fundus, 1.1.1.37). Admins only: no
	 * NoAdminRequired – Nextcloud refuses everyone else.
	 */
	public function setNetPolicy(): JSONResponse {
		try {
			$p = $this->request->getParams();
			$out = \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->save($p);
			// mail switched off (1.1.5.1, Jo): the mails leave the index at once
			if (array_key_exists('mail', $p) && empty($out['mail'])) {
				\OCP\Server::get(\OCA\Fundus\Service\MailService::class)->purgeIndex();
			}
			return new JSONResponse($out);
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], 422);
		}
	}

	/** The template asked for as the administration shows it. */
	private function templateView(\OCA\Fundus\Service\BinderService $b): JSONResponse {
		return new JSONResponse(\OCA\Fundus\Service\BinderTemplate::view(\OCP\Server::get(\OCP\IConfig::class), $b->types(), (string)$this->request->getParam('base', ''), fn ($x) => $b->tr($x)) + ['never' => $b->neverAll()]);
	}

	/** The words documents are recognised by (Administration settings → Fundus, 1.3.6.49; WordLists). Admins only. */
	public function getWords(): JSONResponse {
		return new JSONResponse(\OCP\Server::get(\OCA\Fundus\Service\WordLists::class)->view($this->l, (string)$this->appManager->getAppVersion('fundus')));
	}

	/** The administrator's changes to them, all at once. Admins only. */
	public function setWords(): JSONResponse {
		$in = $this->request->getParam('lists', null);
		if (!is_array($in)) {
			return new JSONResponse(['error' => 'lists'], 422);
		}
		$kinds = $this->request->getParam('kinds', null);   // ['own' => [[id, name, off]], 'off' => ids] (1.3.6.51)
		if (\OCP\Server::get(\OCA\Fundus\Service\WordLists::class)->save($in, is_array($kinds) ? $kinds : null)) {
			$store = \OCP\Server::get(\OCA\Fundus\Service\IndexStore::class);
			$store->agree();   // "Fundus then looks through all documents": whoever applies words wants them recognised anew (PaperKind::EDITION)
			$store->classChanged();   // the filing asks for some of them, too
		}
		return $this->getWords();
	}

	/** The template of the filing binders (Administration settings → Fundus, 1.2.7.4). Admins only. */
	public function getBinderTemplate(): JSONResponse {
		$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
		return $this->templateView($b);
	}

	/** The groups of the Nextcloud user management, for whom a template is offered (1.3.1.9). Admins only. */
	public function getTemplateGroups(string $q = ''): JSONResponse {
		return new JSONResponse(\OCA\Fundus\Service\TemplateList::groups($q));
	}

	/** A change to it: op add, set, del, reset (base), own (list) – the answer the template anew. Admins only. */
	public function setBinderTemplate(string $op = ''): JSONResponse {
		$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
		if ($op === 'never') {
			// folders never filed, for every user (1.2.7.41)
			$b->setNever(null, $this->request->getParam('folders', []));
			return $this->templateView($b);
		}
		try {
			[$view, $extra] = \OCA\Fundus\Service\BinderTemplate::op(\OCP\Server::get(\OCP\IConfig::class), fn ($x) => $b->tr($x), $b->types(), $op,
				$this->request->getParams());
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], 422);
		}
		return new JSONResponse($view + $extra + ['never' => $b->neverAll()]);
	}

	/**
	 * AI for the filing's rules (Administration settings → Fundus, 1.2.7.15). Admins only. An AI's refusal or a
	 * network error comes back as a message for the admin (502), not as a failure of Fundus.
	 */
	private function aiCall(callable $fn): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			return new JSONResponse($fn($uid));
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], Http::STATUS_UNPROCESSABLE_ENTITY);
		} catch (\RuntimeException $e) {
			$l = \OCP\Server::get(\OCP\L10N\IFactory::class)->get('fundus');
			$m = $e->getMessage();
			$m = match ($m) {
				'internet off' => $l->t('Internet services are switched off below – an AI on the internet cannot be asked. A model in your own network can.'),
				'key' => $l->t('No key saved for the AI.'),
				'model' => $l->t('No model named for the AI.'),
				'no models' => $l->t('The AI named no models that can answer.'),
				default => $m,
			};
			return new JSONResponse(['error' => $m], 502);
		} catch (\Throwable $e) {
			return $this->internalError($e, 'ai failed');
		}
	}

	public function getAi(): JSONResponse {
		return $this->aiCall(fn () => ['settings' => \OCP\Server::get(\OCA\Fundus\Service\AiService::class)->settings()]);
	}

	public function setAi(): JSONResponse {
		$p = array_intersect_key($this->request->getParams(), array_flip(['on', 'provider', 'url', 'model', 'key']));
		return $this->aiCall(fn () => ['settings' => \OCP\Server::get(\OCA\Fundus\Service\AiService::class)->save($p)]);
	}

	public function testAi(): JSONResponse {
		return $this->aiCall(fn () => \OCP\Server::get(\OCA\Fundus\Service\AiService::class)->test());
	}

	/** One's own filing as a file: a plain download address, like a document's (1.3.1.4). */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function exportBinders(): \OCP\AppFramework\Http\Response {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		$who = trim((string)preg_replace('/[^A-Za-z0-9._-]+/', '_', $uid), '_') ?: 'user';
		return $this->jsonFile(\OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->exportNodes($uid, (string)$this->appManager->getAppVersion('fundus')), 'fundus-ablage-' . $who);
	}

	/** The template as a JSON file (TemplateFile). Admins only; reads only, so a plain download address will do. */
	#[NoCSRFRequired]
	public function exportTemplate(string $base = ''): \OCP\AppFramework\Http\Response {
		return $this->jsonFile(\OCP\Server::get(\OCA\Fundus\Service\TemplateFile::class)->export((string)$this->appManager->getAppVersion('fundus'), $base), 'fundus-ablage-vorlage' . $this->templateSlug($base));
	}

	/** Such a file, its name with the day and time where the person is. */
	private function jsonFile(array $data, string $name): \OCP\AppFramework\Http\DataDownloadResponse {
		$now = new \DateTime('now', \OCP\Server::get(\OCP\IDateTimeZone::class)->getTimeZone());
		$r = new \OCP\AppFramework\Http\DataDownloadResponse((string)json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
			$name . '-' . $now->format('Y-m-d_H-i') . '.json', 'application/json');
		$r->addHeader('Cache-Control', 'no-store');
		return $r;
	}

	/** Which template, for the file's name: "-privat", "-firma", an own one by its name. */
	private function templateSlug(string $base): string {
		$c = \OCP\Server::get(\OCP\IConfig::class);
		if ($base === '' || !\OCA\Fundus\Service\TemplateList::exists($c, $base)) {
			return '';
		}
		$known = ['private' => 'privat', 'company' => 'firma', 'teacher' => 'schule-lehrkraefte', 'schooladmin' => 'schule-verwaltung', 'pupil' => 'schule-schueler',
			'research' => 'universitaet-lehre', 'student' => 'universitaet-studierende'];
		$n = $known[$base] ?? strtr(mb_strtolower(\OCA\Fundus\Service\TemplateList::name($c, $base, fn ($x) => $x), 'UTF-8'), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
		$n = trim(preg_replace('/[^a-z0-9]+/', '-', $n) ?? '', '-');
		return $n === '' ? '' : '-' . substr($n, 0, 40);
	}

	/** Such a file back in: it replaces the template. */
	public function importTemplate(string $data = '', string $base = ''): JSONResponse {
		return $this->aiCall(fn () => \OCP\Server::get(\OCA\Fundus\Service\TemplateFile::class)->import($data, $base));
	}

	/** Text recognition (Administration settings → Fundus, 1.1.1.71): on/off, languages. Admins only. */
	public function setOcr(): JSONResponse {
		try {
			return new JSONResponse(\OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->save($this->request->getParams()));
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], 422);
		}
	}

	/** Text recognition: this user's own folders and switch (personal settings → Fundus, 1.1.1.97). */
	#[NoAdminRequired]
	public function myOcr(): JSONResponse {
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->userSettings($uid));
	}

	#[NoAdminRequired]
	public function setMyOcr(): JSONResponse {
		$p = $this->request->getParams();
		$in = array_intersect_key($p, ['on' => 1, 'folders' => 1, 'skip' => 1, 'oversample' => 1]);
		return $this->collectCall(fn ($uid) => \OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->saveUser($uid, $in));
	}

	/** All users' progress, for the admin page while it is open (admins only, 1.1.1.104). */
	public function allProgress(): JSONResponse {
		return new JSONResponse(\OCP\Server::get(\OCA\Fundus\Service\StatusService::class)->allProgress());
	}

	/** Text recognition: the settings and counts, for the admin page while it is open (admins only). */
	public function getOcr(): JSONResponse {
		return new JSONResponse(\OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->settings() ?? []);
	}

	/** Text recognition: the waiting PDFs off the list (admins only, 1.1.1.85). @return the new settings */
	public function clearOcr(): JSONResponse {
		$ocr = \OCP\Server::get(\OCA\Fundus\Service\OcrService::class);
		$ocr->clearQueue();
		return new JSONResponse($ocr->settings() ?? []);
	}

	/** Text recognition: the failed PDFs once more (admins only). @return the new settings */
	public function retryOcr(): JSONResponse {
		$ocr = \OCP\Server::get(\OCA\Fundus\Service\OcrService::class);
		$ocr->retryFailed();
		return new JSONResponse($ocr->settings() ?? []);
	}

	/** Text recognition: failed PDFs set aside for good, or (back) all set aside ones back (admins only, 1.2.6.45). */
	public function asideOcr(array $ids = [], bool $back = false): JSONResponse {
		$ocr = \OCP\Server::get(\OCA\Fundus\Service\OcrService::class);
		$back ? $ocr->bringBack() : $ocr->setAside($ids);
		return new JSONResponse($ocr->settings() ?? []);
	}

	/**
	 * Text recognition: the failed PDFs the admin may open, as a zip (admins only, 1.1.2.38). A plain
	 * download link of the admin page: GET, nothing changes on the server.
	 */
	#[NoCSRFRequired]
	public function ocrFailedZip(): Http\Response {
		$user = \OCP\Server::get(IUserSession::class)->getUser();
		$z = $user === null ? null : \OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->failedZip($user->getUID());
		if ($z === null) {
			return new Http\NotFoundResponse();
		}
		$fh = fopen($z['path'], 'rb');
		if ($fh === false) {
			return new Http\NotFoundResponse();
		}
		$r = new Http\StreamResponse($fh);
		$r->addHeader('Content-Type', 'application/zip');
		// with the time (1.1.2.94, Jo: several downloads a day without renaming), in the user's time zone
		$when = \OCP\Server::get(\OCA\Fundus\Service\OcrService::class)->localTime('Y-m-d-H-i');
		$r->addHeader('Content-Disposition', 'attachment; filename="fundus-ocr-failed-' . $when . '.zip"');
		$r->addHeader('Content-Length', (string)filesize($z['path']));
		$r->addHeader('Cache-Control', 'no-store');
		return $r;
	}

	/** All songs of an album favourites, or none (1.1.1.36): the album's star. @return {favs, count} */
	#[NoAdminRequired]
	public function setAlbumPin(string $album = ''): JSONResponse {
		$on = (bool)$this->request->getParam('on', false);
		return $this->collectCall(function ($uid) use ($album, $on) {
			$ids = trim($album) === '' ? [] : $this->search->albumFileIds($uid, trim($album));
			$n = count($this->pins->setMany($uid, $ids, $on)['ids']);   // one commit for the album (1.3.5.13)
			// ids: every song of the album, now on or off (1.1.1.56: the app's and page's favourites
			// store takes them with the stand number)
			return ['favs' => $on ? $n : 0, 'count' => count($ids), 'ids' => array_values(array_map('intval', $ids)), 'on' => $on,
				'rev' => \OCA\Fundus\Service\PinService::rev()];
		});
	}

	/**
	 * The folders inside one of the user's folders, for the app's folder choice in the filter (the
	 * Fundus page uses Nextcloud's own file picker). Hidden folders and those the user excluded from
	 * Fundus are left out.
	 */
	#[NoAdminRequired]
	public function folders(string $path = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($path) {
			$home = $this->root->getUserFolder($uid);
			$rel = trim($path, '/');
			try {
				$dir = $rel === '' ? $home : $home->get($rel);
			} catch (\OCP\Files\NotFoundException $e) {
				throw new \InvalidArgumentException($this->l->t('The folder was not found.'));
			}
			if (!$dir instanceof \OCP\Files\Folder) {
				throw new \InvalidArgumentException($this->l->t('The folder was not found.'));
			}
			$here = '/' . trim((string)$home->getRelativePath($dir->getPath()), '/');
			$names = [];
			foreach ($dir->getDirectoryListing() as $n) {
				$name = $n->getName();
				if (!$n instanceof \OCP\Files\Folder || str_starts_with($name, '.')) {
					continue;
				}
				if ($this->excludes->isExcluded($uid, rtrim($here, '/') . '/' . $name)) {
					continue;
				}
				$names[] = $name;
			}
			natcasesort($names);
			return ['path' => $here === '/' ? '' : $here, 'folders' => array_values($names)];
		});
	}

	/** Fundus' language for this user: auto (account and device), de or en (account menu). */
	#[NoAdminRequired]
	public function setLang(string $lang = 'auto'): JSONResponse {
		return $this->collectCall(fn ($uid) => ['choice' => $this->lang->setChoice($uid, $lang)]);
	}

	/** The tags in use, most used first (suggestions). */
	#[NoAdminRequired]
	public function allTags(): JSONResponse {
		return $this->collectCall(fn ($uid) => ['tags' => $this->props->allTags($uid), 'recent' => $this->props->recentTags($uid)]);
	}

	/** A file by its path, in the form of a search hit (MiniMark asks to open a linked file). */
	#[NoAdminRequired]
	public function fileInfo(string $path = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($path) {
			try {
				$n = $this->root->getUserFolder($uid)->get(ltrim($path, '/'));
			} catch (\OCP\Files\NotFoundException $e) {
				throw new \InvalidArgumentException('not found');
			}
			$isDir = $n instanceof \OCP\Files\Folder;
			$mime = $isDir ? 'httpd/unix-directory' : (string)$n->getMimetype();
			return [
				'fileId' => (int)$n->getId(), 'name' => $n->getName(), 'path' => '/' . ltrim($path, '/'),
				'type' => $this->search->typeOf($mime, $n->getName()), 'mime' => $mime,
				'size' => (int)$n->getSize(), 'mtime' => (int)$n->getMTime(),
			];
		});
	}

	/** List preview of a clip: its first picture as a small square JPEG (/api/thumb?id=…&v=mtime). */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function thumb(int $id = 0, int $s = 240): Http\Response {
		$user = $this->userSession->getUser();
		$jpg = null;
		try {
			// s: the side in pixels (music covers: 240 in the list, larger in the player; 1.1.0.66)
			$jpg = $user === null || $this->hiddenFile($user->getUID(), $id) ? null : $this->collector->thumb($user->getUID(), $id, $s);
		} catch (\Throwable $e) {
			$jpg = null;
		}
		if ($jpg === null) {
			return new Http\Response(Http::STATUS_NOT_FOUND);
		}
		$r = new Http\DataDisplayResponse($jpg, Http::STATUS_OK, ['Content-Type' => 'image/jpeg']);
		$r->cacheFor(31536000, false, true);   // the address carries the file's change time
		return $r;
	}

	/** The still of a video for the lists (1.2.7.83): /api/still/<fileId>?v=<mtime>; 404 while there is none. */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	public function still(int $fileId = 0): Http\Response {
		$uid = $this->uid();
		try {
			$jpg = $uid === null || $this->hiddenFile($uid, $fileId) ? null : $this->stills->picture($uid, $fileId);
		} catch (\Throwable $e) {
			$jpg = null;
		}
		if ($jpg === null) {
			$r = new Http\Response(Http::STATUS_NOT_FOUND);
			$r->cacheFor(0);   // asked again once it is made
			return $r;
		}
		$r = new Http\DataDisplayResponse($jpg, Http::STATUS_OK, ['Content-Type' => 'image/jpeg']);
		if (\OCA\Fundus\Service\StillService::oneColour($jpg)) {
			$r->cacheFor(0);   // black or plain (1.3.4.0): perhaps from before service 13 and soon made anew under the same address
		} else {
			$r->cacheFor(31536000, false, true);   // the address carries the video's change time
		}
		return $r;
	}

	// ------------------------------------------------------------------ the private area (1.2.7.86)

	/** The path of a file in the user's view, null when he cannot reach it. */
	private function pathOf(string $uid, int $id): ?string {
		try {
			$home = $this->root->getUserFolder($uid);
			$node = $id > 0 ? ($home->getById($id)[0] ?? null) : null;
			return $node === null ? null : '/' . ltrim((string)$home->getRelativePath($node->getPath()), '/');
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** A private file while the private area is locked: asked for by its id, it is not there. */
	private function hiddenFile(string $uid, int $id): bool {
		try {
			if ($id <= 0 || !$this->privacy->hides($uid)) {
				return false;
			}
			if (isset($this->privacy->marked($uid)[$id])) {
				return true;
			}
			$path = $this->pathOf($uid, $id);
			return $path !== null && $this->privacy->inFolders($uid, $path);
		} catch (\Throwable $e) {
			return false;
		}
	}

	/** Its answers: wrong PIN/password and the wait after too many, or locked. */
	private function privateCall(callable $fn): JSONResponse {
		$uid = $this->uid();
		if ($uid === null) {
			return new JSONResponse([], Http::STATUS_UNAUTHORIZED);
		}
		try {
			return new JSONResponse($fn($uid));
		} catch (\OCA\Fundus\Service\PrivacyDenied $e) {
			// not 403: the app takes that for a lost sign-in; "pin:0", "wait:120" – the reason and the seconds to wait
			return new JSONResponse(['error' => $e->why . ':' . $e->wait, 'wait' => $e->wait], Http::STATUS_CONFLICT);
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['error' => $e->getMessage()], Http::STATUS_UNPROCESSABLE_ENTITY);
		} catch (\Throwable $e) {
			return $this->internalError($e, 'private area');
		}
	}

	/** The settings with "Never file" (1.2.7.94, Jo: it belongs to the private area) – only while they may be seen. */
	private function withNever(string $uid, array $s): array {
		if (!$this->privacy->hides($uid)) {
			$b = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class);
			$s += ['never' => $b->neverOwn($uid), 'neverAll' => $b->neverAll()];
		}
		return $s;
	}

	#[NoAdminRequired]
	public function privateGet(): JSONResponse {
		return $this->privateCall(fn ($uid) => $this->withNever($uid, $this->privacy->settings($uid)) + ['wait' => $this->privacy->waitLeft($uid)]);
	}

	#[NoAdminRequired]
	public function privateUnlock(string $pin = ''): JSONResponse {
		return $this->privateCall(fn ($uid) => $this->privacy->unlock($uid, $pin)
			+ ['binder' => \OCP\Server::get(\OCA\Fundus\Service\PrivateBinder::class)->root($uid)]);
	}

	#[NoAdminRequired]
	public function privateLock(): JSONResponse {
		return $this->privateCall(fn ($uid) => $this->privacy->lock($uid));
	}

	#[NoAdminRequired]
	public function privateMark(int $id = 0, bool $on = true): JSONResponse {
		return $this->privateCall(function ($uid) use ($id, $on) {
			if ($id <= 0 || $this->pathOf($uid, $id) === null) {
				throw new \InvalidArgumentException('not found');
			}
			return ['marked' => $this->privacy->mark($uid, $id, $on)] + $this->privacy->state($uid);
		});
	}

	#[NoAdminRequired]
	public function privateSave(): JSONResponse {
		$f = $this->request->getParam('folders', null);
		$m = $this->request->getParam('minutes', null);
		return $this->privateCall(fn ($uid) => $this->withNever($uid, $this->privacy->save($uid, is_array($f) ? array_slice(array_map('strval', $f), 0, 100) : null,
			$m === null || $m === '' ? null : (int)$m)));
	}

	#[NoAdminRequired]
	public function privatePin(string $old = '', string $pin = ''): JSONResponse {
		return $this->privateCall(fn ($uid) => $this->withNever($uid, $this->privacy->setPin($uid, $old, $pin)));
	}

	#[NoAdminRequired]
	public function privateForget(string $password = ''): JSONResponse {
		return $this->privateCall(fn ($uid) => $this->withNever($uid, $this->privacy->forgetPin($uid, $password)));
	}

	/** The help (help/help.de.html or help.en.html) in Fundus' language, as HTML for the help sheet. */
	#[NoAdminRequired]
	public function help(): JSONResponse {
		$lang = $this->lang->current() === 'de' ? 'de' : 'en';
		$f = $this->appManager->getAppPath(Application::APP_ID) . '/help/help.' . $lang . '.html';
		$html = is_readable($f) ? (string)file_get_contents($f) : '';
		$html = preg_replace('/<!--.*?-->/s', '', $html) ?? $html;   // the note for whoever edits it
		// pictures (1.2.1.1): src="help-img/x.webp" → img/help/x.webp of the app, wherever it is installed
		$html = preg_replace_callback('#src="help-img/([a-z0-9._-]+)"#i', function ($m) {
			try {
				return 'src="' . \OCP\Server::get(\OCP\IURLGenerator::class)->imagePath(Application::APP_ID, 'help/' . $m[1]) . '"';
			} catch (\Throwable $e) {
				return 'src=""';
			}
		}, $html) ?? $html;
		return new JSONResponse(['lang' => $lang, 'html' => trim($html)]);
	}

	/** The place name for a photo's coordinates (OpenStreetMap; only the coordinates are sent). */
	#[NoAdminRequired]
	public function geocode(float $lat = 0, float $lon = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($lat, $lon) {
			$geo = \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class);
			// switched off (the default): nothing leaves the server
			$p = $geo->enabled($uid) ? $geo->place($lat, $lon) : ['city' => '', 'street' => ''];
			// place: "Berlin, Musterstraße" (only the city when the street is not known)
			return ['place' => $p['city'] . ($p['street'] !== '' ? ', ' . $p['street'] : ''), 'city' => $p['city']];
		});
	}

	/**
	 * The (i) panel of a photo or video (1.1.0.17): size, type, date and – for photos – the camera's
	 * data (TextExtractor::exifDetails), the place name only with "Place names" switched on.
	 */
	#[NoAdminRequired]
	public function exif(int $fileId = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($fileId) {
			$home = $this->root->getUserFolder($uid);
			$node = $fileId > 0 && !$this->hiddenFile($uid, $fileId) ? ($home->getById($fileId)[0] ?? null) : null;
			if (!$node instanceof \OCP\Files\File) {
				throw new \InvalidArgumentException('not found');
			}
			$out = ['name' => $node->getName(), 'size' => (int)$node->getSize(), 'mime' => $node->getMimetype(), 'mtime' => (int)$node->getMTime()];
			// music: title, artist, album, year and whether there is a cover (1.1.0.66)
			if (\OCA\Fundus\Service\AudioTags::isAudio((string)$out['mime'], (string)$out['name'])) {
				$fh = $node->fopen('rb');
				if ($fh !== false) {
					try {
						$t = \OCA\Fundus\Service\AudioTags::read($fh, false);
						$out += ['title' => $t['title'], 'artist' => $t['artist'], 'album' => $t['album'], 'year' => $t['year'], 'cover' => $t['hasCover']];
					} finally {
						fclose($fh);
					}
				}
			}
			if (str_starts_with((string)$out['mime'], 'image/')) {
				$fh = null;
				try {
					$fh = $node->fopen('r');
					$out += \OCP\Server::get(\OCA\Fundus\Service\TextExtractor::class)->exifDetails($fh);
				} catch (\Throwable $e) {
					// no photo data: size and type only
				} finally {
					if (is_resource($fh)) {
						fclose($fh);
					}
				}
			}
			if (isset($out['lat'], $out['lon'])) {
				$geo = \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class);
				if ($geo->enabled($uid)) {
					$p = $geo->place((float)$out['lat'], (float)$out['lon']);
					$out['place'] = $p['city'] . ($p['street'] !== '' ? ', ' . $p['street'] : '');
				}
			}
			return $out;
		});
	}

	/** Place names on / off for this user (account dialog, menu). */
	#[NoAdminRequired]
	public function setGeocode(bool $on = false): JSONResponse {
		return $this->collectCall(fn ($uid) => ['on' => \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class)->setEnabled($uid, $on)]);
	}

	/** Covers from the internet on / off for this user (account dialog; 1.1.1.8). */
	#[NoAdminRequired]
	public function setCovers(bool $on = false): JSONResponse {
		return $this->collectCall(fn ($uid) => ['on' => \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->setEnabled($uid, $on)]);
	}

	/** Covers from the internet: the numbers and the albums without a match (account menu; 1.1.1.12). */
	#[NoAdminRequired]
	public function coverStats(): JSONResponse {
		return $this->collectCall(function ($uid) {
			$oc = \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class);
			return ['on' => $oc->enabled($uid)] + ($oc->enabled($uid) ? $oc->stats($uid) : []);
		});
	}

	/** One album without a match asked for again now (account menu; 1.1.1.12). */
	#[NoAdminRequired]
	public function retryCover(string $k = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($k) {
			$oc = \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class);
			return ['status' => $oc->enabled($uid) && preg_match('/^[0-9a-f]{32}$/', $k) ? $oc->retry($uid, $k) : 'gone'];
		});
	}

	/** The closest answer under an album without a match taken as its cover (account menu; 1.1.1.55). */
	#[NoAdminRequired]
	public function takeCover(string $k = ''): JSONResponse {
		return $this->collectCall(function ($uid) use ($k) {
			$oc = \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class);
			return ['status' => $oc->enabled($uid) && preg_match('/^[0-9a-f]{32}$/', $k) ? $oc->take($uid, $k) : 'gone'];
		});
	}

	/** All albums without a match back into the cover search (account menu; 1.1.1.28): the count. */
	#[NoAdminRequired]
	public function retryAllCovers(): JSONResponse {
		return $this->collectCall(function ($uid) {
			$oc = \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class);
			return ['n' => $oc->enabled($uid) ? $oc->includeMisses($uid) : 0];
		});
	}

	/** An excluded album back into the cover search (account menu; 1.1.1.25). */
	#[NoAdminRequired]
	public function includeCover(string $k = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => ['ok' => preg_match('/^[0-9a-f]{32}$/', $k) === 1
			&& \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->include($uid, $k)]);
	}

	/** One album left out of the cover search for good (account menu; 1.1.1.14). */
	#[NoAdminRequired]
	public function excludeCover(string $k = ''): JSONResponse {
		return $this->collectCall(fn ($uid) => ['ok' => preg_match('/^[0-9a-f]{32}$/', $k) === 1
			&& \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->exclude($uid, $k)]);
	}

	/** A wrong cover from the internet removed (player); its album is not asked for again. */
	#[NoAdminRequired]
	public function forgetCover(int $id = 0): JSONResponse {
		return $this->collectCall(function ($uid) use ($id) {
			$root = \OCP\Server::get(\OCP\Files\IRootFolder::class);
			if ($root->getUserFolder($uid)->getById($id) === []) {
				return ['ok' => false];   // not one of this user's files
			}
			$store = \OCP\Server::get(\OCA\Fundus\Service\IndexStore::class);
			$doc = $store->getDoc($id);
			$ak = $doc === null ? null : \OCA\Fundus\Service\SearchService::albumKeyOf(
				\OCA\Fundus\Service\AudioTags::slots((string)($store->contents([$id])[$id] ?? '')), (string)$doc['path']);
			if ($ak === null) {
				return ['ok' => false];
			}
			\OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->forget($ak);
			$store->markChanged();   // the lists show it without the picture
			return ['ok' => true];
		});
	}
}
