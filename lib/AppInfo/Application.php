<?php

declare(strict_types=1);

namespace OCA\Fundus\AppInfo;

use OCA\Fundus\Listener\FileEventListener;
use OCA\Fundus\Search\FundusSearchProvider;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\Files\Events\Node\BeforeNodeDeletedEvent;
use OCP\Files\Events\Node\NodeCreatedEvent;
use OCP\Files\Events\Node\NodeRenamedEvent;
use OCP\Files\Events\Node\NodeWrittenEvent;

class Application extends App implements IBootstrap {

	public const APP_ID = 'fundus';
	/**
	 * The app icon's own version (1.1.0.87): in the icon addresses instead of the app version – a new
	 * address made Chrome and Edge report "App update available" with every release. Raise it only
	 * when the icon pictures change.
	 */
	public const ICON_VERSION = '2';

	/** Name of the per-user collection folder. */
	public const FOLDER_NAME = 'Fundus';

	public function __construct() {
		parent::__construct(self::APP_ID);
		// Bundled third-party libraries (PDF text, German stemming), installed
		// by the build script via composer. The app works without them, with
		// reduced features (see IndexStatus).
		$autoload = __DIR__ . '/../../vendor/autoload.php';
		if (is_file($autoload)) {
			require_once $autoload;
		}
	}

	public function register(IRegistrationContext $context): void {
		$context->registerEventListener(NodeCreatedEvent::class, FileEventListener::class);
		$context->registerEventListener(NodeWrittenEvent::class, FileEventListener::class);
		$context->registerEventListener(NodeRenamedEvent::class, FileEventListener::class);
		$context->registerEventListener(BeforeNodeDeletedEvent::class, FileEventListener::class);
		$context->registerEventListener(\OCP\Files\Events\Node\NodeCopiedEvent::class, FileEventListener::class);
		// Restored from the trash bin (no created/renamed event for the target). The event lives in
		// OCP\Files\Events\Node; registered by name (unknown names do no harm), the trash bin's own too.
		$context->registerEventListener('OCP\\Files\\Events\\Node\\NodeRestoredEvent', FileEventListener::class);
		$context->registerEventListener('OCA\\Files_Trashbin\\Events\\NodeRestoredEvent', FileEventListener::class);
		$context->registerSearchProvider(FundusSearchProvider::class);
		// the admins hear of a server running short of storage (1.2.0.2)
		$context->registerNotifierService(\OCA\Fundus\Notification\Notifier::class);
		// Fundus' own language rule (German only when account and device speak German, or as the user
		// set it) for every class of the app that asks for translations – one place, no mixing.
		$context->registerService(\OCP\IL10N::class,
			fn (\Psr\Container\ContainerInterface $c) => $c->get(\OCA\Fundus\Service\LangService::class)->l10n());
	}

	public function boot(IBootContext $context): void {
	}
}
