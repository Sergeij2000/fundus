<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IL10N;
use OCP\IRequest;
use OCP\IUserSession;
use OCP\L10N\IFactory;

/**
 * Fundus' language, the same everywhere (app, Fundus page, server messages): German only when
 * both the Nextcloud account and the device (browser / operating system) speak German –
 * otherwise English. Each user can also fix it ("de" or "en") in the account menu.
 * The app's code holds the English texts; German comes from l10n/de.json.
 */
class LangService {

	public const CHOICES = ['auto', 'de', 'en'];

	private ?string $current = null;

	public function __construct(
		private IConfig $config,
		private IUserSession $session,
		private IRequest $request,
		private IFactory $factory,
	) {
	}

	/** The user's setting: auto (default), de or en. */
	public function choice(?string $uid = null): string {
		$uid ??= $this->session->getUser()?->getUID();
		if ($uid === null || $uid === '') {
			return 'auto';
		}
		$v = (string)$this->config->getUserValue($uid, 'fundus', 'lang', 'auto');
		return in_array($v, self::CHOICES, true) ? $v : 'auto';
	}

	public function setChoice(string $uid, string $choice): string {
		if (!in_array($choice, self::CHOICES, true)) {
			throw new \InvalidArgumentException('Unknown language');
		}
		$this->config->setUserValue($uid, 'fundus', 'lang', $choice);
		$this->current = null;
		return $choice;
	}

	/** "de" or "en" for this request. */
	public function current(): string {
		if ($this->current !== null) {
			return $this->current;
		}
		$user = $this->session->getUser();
		$choice = $this->choice($user?->getUID());
		if ($choice !== 'auto') {
			return $this->current = $choice;
		}
		$device = $this->deviceLanguage();
		if ($user === null) {
			// signed out: only the device tells (else Nextcloud's default)
			$nc = $device !== '' ? $device : (string)$this->config->getSystemValue('default_language', 'en');
			return $this->current = str_starts_with(strtolower($nc), 'de') ? 'de' : 'en';
		}
		$nc = '';
		try {
			$nc = (string)$this->factory->getUserLanguage($user);
		} catch (\Throwable $e) {
			$nc = (string)$this->config->getUserValue($user->getUID(), 'core', 'lang', '');
		}
		$ncDe = $nc === '' || str_starts_with(strtolower($nc), 'de');
		// no device language known (background jobs, occ): the account decides alone
		$deviceDe = $device === '' || str_starts_with($device, 'de');
		return $this->current = ($ncDe && $deviceDe) ? 'de' : 'en';
	}

	/** The device's first language from the browser (Accept-Language), lower case, or ''. */
	private function deviceLanguage(): string {
		try {
			$h = (string)$this->request->getHeader('Accept-Language');
		} catch (\Throwable $e) {
			return '';
		}
		$first = trim(explode(',', $h)[0] ?? '');
		$first = strtolower(trim(explode(';', $first)[0]));
		return preg_match('/^[a-z]{2,3}(?:[-_][a-z0-9]+)*$/', $first) ? $first : '';
	}

	/** Fundus' translations for this request. */
	public function l10n(): IL10N {
		return $this->factory->get('fundus', $this->current() === 'de' ? 'de' : 'en');
	}

	/** And for a user while nobody is signed in (background jobs, 1.3.6.42): what he chose, else his account's language. */
	public function l10nOf(string $uid): IL10N {
		$v = $this->choice($uid);
		if ($v === 'auto') {
			$v = strtolower((string)$this->config->getUserValue($uid, 'core', 'lang', (string)$this->config->getSystemValue('default_language', 'en')));
		}
		return $this->factory->get('fundus', str_starts_with($v, 'de') ? 'de' : 'en');
	}
}
