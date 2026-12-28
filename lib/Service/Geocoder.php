<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Http\Client\IClientService;
use OCP\ICacheFactory;
use OCP\IConfig;
use Psr\Log\LoggerInterface;

/**
 * Place name for a photo's coordinates (photos chosen with "+" carry only coordinates; the iPhone
 * shortcut looks the name up itself). Asks OpenStreetMap's Nominatim. Sent are the two numbers and
 * nothing else of the user: no user name, no address, no language, no cookie – only a fixed
 * User-Agent naming the app, which Nominatim's usage policy requires (Jo, 1.0.4.56).
 * Answers are cached (about 100 m), and requests are kept at most one per second (the policy).
 */
class Geocoder {
	private const AGENT = 'Fundus (Nextcloud app; https://jofabry.de/index.html?project=projekt-fundus)';

	public function __construct(
		private IClientService $http,
		private ICacheFactory $caches,
		private IConfig $config,
		private LoggerInterface $logger,
		private ?NetPolicy $net = null,
	) {
		$this->net ??= new NetPolicy($config);
	}

	/** Switched on by the user (account dialog / menu)? Off unless switched on (Jo). */
	public function enabled(string $uid): bool {
		return $this->config->getUserValue($uid, 'fundus', 'geocode', '0') === '1';
	}

	public function setEnabled(string $uid, bool $on): bool {
		$this->config->setUserValue($uid, 'fundus', 'geocode', $on ? '1' : '0');
		return $on;
	}

	/**
	 * The place: ['city' => city, town, village …, 'street' => the street, if known] – both '' when
	 * nothing is known or the service is unreachable. The street since 1.0.4.62 ("Berlin, Musterstraße").
	 */
	public function place(float $lat, float $lon): array {
		$none = ['city' => '', 'street' => ''];
		if (!$this->net->geocoding()) {
			return $none;   // not allowed by the admin (1.1.1.37)
		}
		if (!is_finite($lat) || !is_finite($lon) || abs($lat) > 90 || abs($lon) > 180) {
			return $none;
		}
		// the admin's own server has its own answers and its own pace (1.1.1.37)
		$cache = $this->caches->createDistributed('fundus-geo2-' . substr(md5($this->net->geocoderUrl()), 0, 8));
		$k = sprintf('%.4f,%.4f', $lat, $lon);   // about 10 m: a street is that narrow
		$hit = json_decode((string)$cache->get($k), true);
		if (is_array($hit) && isset($hit['city'], $hit['street'])) {
			return ['city' => (string)$hit['city'], 'street' => (string)$hit['street']];
		}
		// one request per second at most (several photos come one after another)
		$last = (float)($cache->get('last') ?? 0);
		$wait = $last + 1.05 - microtime(true);
		if ($wait > 0) {
			usleep((int)min(2e6, $wait * 1e6));
		}
		$cache->set('last', (string)microtime(true), 10);
		try {
			$resp = $this->http->newClient()->get($this->net->geocoderUrl() . '?' . http_build_query([
				'format' => 'jsonv2',
				'lat' => sprintf('%.6F', $lat),
				'lon' => sprintf('%.6F', $lon),
				'zoom' => 17,   // down to the street
				'addressdetails' => 1,
			]), [
				'timeout' => 8,
				'connect_timeout' => 4,
				'headers' => ['User-Agent' => self::AGENT],
			]);
			$j = json_decode((string)$resp->getBody(), true);
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: place name lookup failed: ' . $e->getMessage(), ['app' => 'fundus']);
			return $none;
		}
		$a = is_array($j) && is_array($j['address'] ?? null) ? $j['address'] : [];
		$name = '';
		foreach (['city', 'town', 'village', 'municipality', 'hamlet', 'suburb', 'county', 'state'] as $f) {
			if (is_string($a[$f] ?? null) && trim($a[$f]) !== '') {
				$name = trim($a[$f]);
				break;
			}
		}
		$street = '';
		foreach (['road', 'pedestrian', 'footway', 'square', 'path', 'cycleway'] as $f) {
			if (is_string($a[$f] ?? null) && trim($a[$f]) !== '') {
				$street = trim($a[$f]);
				break;
			}
		}
		$out = ['city' => $name, 'street' => $name !== '' ? $street : ''];
		$cache->set($k, (string)json_encode($out), 30 * 86400);
		return $out;
	}
}
