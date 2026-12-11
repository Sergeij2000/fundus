<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * What the admin allows Fundus to ask on the internet (1.1.1.37, Administration settings →
 * Fundus): one main switch, the place-name server, and each cover service. A user's own switches
 * (account menu) work only within this. A new installation starts with the main switch off and
 * MusicBrainz as the only cover service; an existing one keeps everything on (migration).
 */
class NetPolicy {
	public const SERVICES = ['musicbrainz', 'deezer', 'itunes'];
	public const GEOCODER_DEFAULT = 'https://nominatim.openstreetmap.org/reverse';

	public function __construct(private IConfig $config) {
	}

	/** The main switch: may Fundus connect to the internet at all? */
	public function allowed(): bool {
		return $this->config->getAppValue('fundus', 'net', '0') === '1';
	}

	/** The reverse-geocoding address (Nominatim's API) – the public one or the admin's own. */
	public function geocoderUrl(): string {
		$u = trim($this->config->getAppValue('fundus', 'geocoder_url', ''));
		return preg_match('#^https?://[^\s]+$#i', $u) ? $u : self::GEOCODER_DEFAULT;
	}

	public function geocoding(): bool {
		return $this->allowed() && $this->config->getAppValue('fundus', 'net_geocode', '1') === '1';
	}

	/** One cover service allowed (musicbrainz, deezer, itunes)? */
	public function cover(string $service): bool {
		return $this->allowed() && $this->config->getAppValue('fundus', 'covers_' . $service, $service === 'musicbrainz' ? '1' : '0') === '1';
	}

	/**
	 * Mail accounts over IMAP (1.1.1.120): users may connect their mailboxes. Separate from the
	 * internet switch – a mail server may as well be in the own network. Off by default.
	 */
	public function mailAllowed(): bool {
		return $this->config->getAppValue('fundus', 'mail', '0') === '1';
	}

	/** Any cover service at all. */
	public function covers(): bool {
		foreach (self::SERVICES as $s) {
			if ($this->cover($s)) {
				return true;
			}
		}
		return false;
	}

	/** @return array{net:bool, geocode:bool, geocoderUrl:string, covers:array<string,bool>} for the admin page */
	public function all(): array {
		$c = [];
		foreach (self::SERVICES as $s) {
			$c[$s] = $this->config->getAppValue('fundus', 'covers_' . $s, $s === 'musicbrainz' ? '1' : '0') === '1';
		}
		return [
			'net' => $this->allowed(),
			'geocode' => $this->config->getAppValue('fundus', 'net_geocode', '1') === '1',
			'geocoderUrl' => trim($this->config->getAppValue('fundus', 'geocoder_url', '')),
			'covers' => $c,
			'mail' => $this->mailAllowed(),
			'mailDays' => max(0, (int)$this->config->getAppValue('fundus', 'mail_days', '0')),
		];
	}

	public function save(array $p): array {
		$b = fn ($v) => $v === true || $v === 1 || $v === '1' || $v === 'true' ? '1' : '0';
		if (array_key_exists('net', $p)) {
			$this->config->setAppValue('fundus', 'net', $b($p['net']));
		}
		if (array_key_exists('geocode', $p)) {
			$this->config->setAppValue('fundus', 'net_geocode', $b($p['geocode']));
		}
		if (array_key_exists('geocoderUrl', $p)) {
			$u = trim((string)$p['geocoderUrl']);
			if ($u !== '' && !preg_match('#^https?://[^\s]+$#i', $u)) {
				throw new \InvalidArgumentException('invalid address');
			}
			$this->config->setAppValue('fundus', 'geocoder_url', $u);
		}
		if (array_key_exists('mail', $p)) {
			$this->config->setAppValue('fundus', 'mail', $b($p['mail']));
		}
		if (array_key_exists('mailDays', $p)) {
			// only the mails of the last days (1.1.5.1); empty or 0 = all
			$d = trim((string)$p['mailDays']);
			if ($d !== '' && !preg_match('/^\d{1,5}$/', $d)) {
				throw new \InvalidArgumentException('invalid days');
			}
			$this->config->setAppValue('fundus', 'mail_days', (string)min(36500, (int)$d));
		}
		foreach (self::SERVICES as $s) {
			if (isset($p['covers']) && is_array($p['covers']) && array_key_exists($s, $p['covers'])) {
				$this->config->setAppValue('fundus', 'covers_' . $s, $b($p['covers'][$s]));
			}
		}
		return $this->all();
	}
}
