<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The one command that sets up text recognition and video stills on the server (1.2.7.108, Jo: a Fundus from the App
 * Store said nowhere that both are missing, nor how to get them). The App Store cannot install programs; the admin
 * page shows the command ready to copy, made for this server: snap, regular installation or Docker. The setup script
 * (tools/ocr/fundus_ocr_setup.sh) lies in the app itself, also in the store package.
 */
class ServerSetup {
	public const SCRIPT = 'tools/ocr/fundus_ocr_setup.sh';
	private const PACKAGES = 'ocrmypdf tesseract-ocr-deu tesseract-ocr-osd qpdf ffmpeg';

	/**
	 * What of the service is missing: 'none' (not set up), 'old' (an older service), 'ffmpeg' (no video stills),
	 * '' (all there, or the service does not answer – the page says that itself).
	 */
	public static function state(bool $configured, ?array $info): string {
		if (!$configured) {
			return 'none';
		}
		if ($info === null) {
			return '';
		}
		if ((int)($info['service'] ?? 0) < OcrService::SERVICE) {
			return 'old';
		}
		return ($info['ffmpeg'] ?? '') === '' ? 'ffmpeg' : '';
	}

	/** @param array{app:string, nc:string, user:string, docker:string, gateway:string} $e where this Nextcloud lies */
	public static function command(array $e): string {
		$q = fn (string $s): string => preg_match('#^[\w./:@%+=-]+$#', $s) ? $s : "'" . str_replace("'", "'\\''", $s) . "'";
		$cmd = 'sudo apt update ; sudo apt install -y ' . self::PACKAGES . ' && ';
		if ($e['docker'] !== '') {
			// the service runs on the server, not in the container: the app is copied out of it, the service listens
			// on the container's gateway
			return $cmd . 'sudo docker cp ' . $q($e['docker'] . ':' . $e['app'] . '/.') . ' /tmp/fundus-app && sudo bash /tmp/fundus-app/' . self::SCRIPT
				. ' --bind ' . $q($e['gateway'] !== '' ? $e['gateway'] : '172.17.0.1')
				. ' --occ "docker exec --user ' . $e['user'] . ' ' . $e['docker'] . ' php ' . $e['nc'] . '/occ"';
		}
		$cmd .= 'sudo bash ' . $q($e['app'] . '/' . self::SCRIPT);
		if (str_starts_with($e['nc'], '/snap/')) {
			return $cmd . ' --occ nextcloud.occ';
		}
		return $cmd . ' --occ "sudo -u ' . $e['user'] . ' php ' . $e['nc'] . '/occ"';
	}

	/** The gateway in the text of /proc/net/route (little-endian hex), '' without one. */
	public static function gateway(string $route): string {
		foreach (explode("\n", $route) as $line) {
			$c = preg_split('/\s+/', trim($line));
			if (count($c) > 2 && $c[1] === '00000000' && preg_match('/^[0-9A-F]{8}$/i', $c[2]) && $c[2] !== '00000000') {
				return implode('.', array_map('hexdec', array_reverse(str_split($c[2], 2))));
			}
		}
		return '';
	}

	/** This server, looked at from inside. */
	public static function here(string $app): array {
		$nc = rtrim((string)\OC::$SERVERROOT, '/');
		// occ wants the user the web server's PHP runs as (the owner of config.php) – that is who asks here
		$u = function_exists('posix_getpwuid') && function_exists('posix_geteuid') ? posix_getpwuid(posix_geteuid()) : false;
		$docker = @is_file('/.dockerenv') || @is_file('/run/.containerenv');
		return ['app' => rtrim($app, '/'), 'nc' => $nc, 'user' => is_array($u) && $u['name'] !== 'root' ? $u['name'] : 'www-data',
			'docker' => $docker ? (string)gethostname() : '', 'gateway' => $docker ? self::gateway((string)@file_get_contents('/proc/net/route')) : ''];
	}
}
