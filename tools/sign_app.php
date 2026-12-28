<?php
/**
 * Fundus – code signature for the Nextcloud app store (appinfo/signature.json), made on the Mac
 * without a Nextcloud: the same as "occ integrity:sign-app" does (OC\IntegrityCheck\Checker):
 * SHA-512 of every file, sorted by path, signed with RSA-PSS (MGF1 SHA-512, salt length 0) by
 * phpseclib 2 – the library Nextcloud verifies with.
 *
 *   php tools/sign_app.php <app folder> <private key> <certificate> <phpseclib autoload.php>
 *   php tools/sign_app.php --verify <app folder> <phpseclib autoload.php>
 *
 * Called by tools/make_release.sh, which fetches phpseclib 2 into a cache folder.
 */

declare(strict_types=1);

/** The files Nextcloud leaves out of the check (ExcludeFileByNameFilterIterator). */
const SKIP_NAMES = ['.DS_Store', '.directory', '.rnd', '.webapp', 'Thumbs.db', 'nextcloud-init-sync.lock'];

function fail(string $m): never {
	fwrite(STDERR, "sign_app: $m\n");
	exit(1);
}

/** @return array<string, string> relative path => sha512, sorted */
function hashes(string $dir): array {
	$dir = rtrim($dir, '/');
	$out = [];
	$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS));
	foreach ($it as $path => $info) {
		if ($info->isDir()) {
			continue;
		}
		$name = $info->getFilename();
		if (in_array($name, SKIP_NAMES, true) || preg_match('/^\.webapp-nextcloud-(\d+\.){2}(\d+)(-r\d+)?$/', $name)) {
			continue;
		}
		$rel = ltrim(substr((string)$path, strlen($dir)), '/');
		if ($rel === 'appinfo/signature.json') {
			continue;
		}
		$out[$rel] = hash_file('sha512', (string)$path);
	}
	ksort($out);
	return $out;
}

$args = array_slice($argv, 1);
if (($args[0] ?? '') === '--verify') {
	[, $dir, $autoload] = $args + [null, '', ''];
	require $autoload;
	$data = json_decode((string)@file_get_contents($dir . '/appinfo/signature.json'), true);
	if (!is_array($data)) {
		fail('no appinfo/signature.json');
	}
	$x509 = new \phpseclib\File\X509();
	$cert = $x509->loadX509($data['certificate']);
	$rsa = new \phpseclib\Crypt\RSA();
	$rsa->loadKey($cert['tbsCertificate']['subjectPublicKeyInfo']['subjectPublicKey']);
	$rsa->setSignatureMode(\phpseclib\Crypt\RSA::SIGNATURE_PSS);
	$rsa->setMGFHash('sha512');
	$rsa->setSaltLength(0);
	if (!$rsa->verify(json_encode($data['hashes']), base64_decode($data['signature']))) {
		fail('signature does not match');
	}
	$now = hashes($dir);
	$diff = array_merge(array_keys(array_diff_assoc($now, $data['hashes'])), array_keys(array_diff_key($data['hashes'], $now)));
	if ($diff !== []) {
		fail('files differ: ' . implode(', ', array_slice($diff, 0, 5)));
	}
	echo 'signature ok, ' . count($now) . " files\n";
	exit(0);
}

[$dir, $keyFile, $certFile, $autoload] = $args + ['', '', '', ''];
if (!is_dir($dir . '/appinfo') || !is_file($keyFile) || !is_file($certFile) || !is_file($autoload)) {
	fail('usage: php sign_app.php <app folder> <key> <certificate> <phpseclib autoload.php>');
}
require $autoload;
$hashes = hashes($dir);
$rsa = new \phpseclib\Crypt\RSA();
if (!$rsa->loadKey((string)file_get_contents($keyFile))) {
	fail('the private key could not be read');
}
$rsa->setSignatureMode(\phpseclib\Crypt\RSA::SIGNATURE_PSS);
$rsa->setMGFHash('sha512');
$rsa->setSaltLength(0);
$x509 = new \phpseclib\File\X509();
$cert = $x509->loadX509((string)file_get_contents($certFile));
if ($cert === false) {
	fail('the certificate could not be read');
}
$data = [
	'hashes' => $hashes,
	'signature' => base64_encode($rsa->sign(json_encode($hashes))),
	'certificate' => $x509->saveX509($cert),
];
file_put_contents($dir . '/appinfo/signature.json', json_encode($data, JSON_PRETTY_PRINT));
echo 'signed ' . count($hashes) . " files\n";
