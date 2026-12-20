<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * An AI reached over its API (1.2.7.15, Jo): Anthropic's Messages API or any OpenAI-compatible one – which also
 * covers local models (Ollama, LM Studio, llama.cpp …). Used only for the filing's rules (AiRules); every setting
 * is on the admin page. The key is kept encrypted (Nextcloud's ICrypto). An address on the internet obeys the
 * main switch "Allow internet services"; one in the own network (localhost and the private address ranges) does not.
 */
class AiService {
	public const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
	public const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
	public const ANTHROPIC_MODEL = 'claude-sonnet-5-5';

	/** @var ?callable(string $url, array $headers, string $body, int $timeout): array{0:int,1:string} for the tests */
	private $transport = null;

	public function __construct(private IConfig $config) {
	}

	public function setTransport(callable $t): void {
		$this->transport = $t;
	}

	private function get(string $k, string $def = ''): string {
		return $this->config->getAppValue('fundus', 'ai_' . $k, $def);
	}

	/** The settings as the admin page shows them (never the key itself). */
	public function settings(): array {
		$provider = $this->get('provider', 'anthropic') === 'openai' ? 'openai' : 'anthropic';
		$used = json_decode($this->get('used', '{}'), true) ?: [];
		if (($used['month'] ?? '') !== date('Y-m')) {
			$used = ['month' => date('Y-m'), 'in' => 0, 'out' => 0, 'calls' => 0];
		}
		return [
			'on' => $this->get('on', '0') === '1',
			'provider' => $provider,
			'url' => $this->get('url'),
			'urlDefault' => $provider === 'openai' ? self::OPENAI_URL : self::ANTHROPIC_URL,
			'model' => $this->get('model'),
			'modelDefault' => $provider === 'openai' ? '' : self::ANTHROPIC_MODEL,
			'hasKey' => $this->get('key') !== '',
			'chars' => max(300, min(6000, (int)$this->get('chars', '1500'))),
			'sample' => max(5, min(60, (int)$this->get('sample', '25'))),
			'mask' => $this->get('mask', '1') === '1',
			'skip' => array_values(array_filter((array)(json_decode($this->get('skip', '[]'), true) ?: []), 'is_string')),
			'folders' => array_values(array_filter((array)(json_decode($this->get('folders', '[]'), true) ?: []), 'is_string')),
			'used' => $used,
		];
	}

	/** One or more settings changed. @return array the settings */
	public function save(array $p): array {
		if (array_key_exists('on', $p)) {
			$this->config->setAppValue('fundus', 'ai_on', !empty($p['on']) && $p['on'] !== 'false' ? '1' : '0');
		}
		if (array_key_exists('provider', $p)) {
			$this->config->setAppValue('fundus', 'ai_provider', $p['provider'] === 'openai' ? 'openai' : 'anthropic');
		}
		if (array_key_exists('url', $p)) {
			$url = trim((string)$p['url']);
			if ($url !== '' && !preg_match('#^https?://[^\s]+$#i', $url)) {
				throw new \InvalidArgumentException('url');
			}
			$this->config->setAppValue('fundus', 'ai_url', $url);
		}
		if (array_key_exists('model', $p)) {
			$this->config->setAppValue('fundus', 'ai_model', mb_substr(trim((string)$p['model']), 0, 200, 'UTF-8'));
		}
		if (array_key_exists('key', $p)) {
			$key = trim((string)$p['key']);
			$this->config->setAppValue('fundus', 'ai_key', $key === '' ? '' : $this->crypto()->encrypt($key));
		}
		foreach (['chars', 'sample'] as $k) {
			if (array_key_exists($k, $p)) {
				$this->config->setAppValue('fundus', 'ai_' . $k, (string)(int)$p[$k]);
			}
		}
		if (array_key_exists('mask', $p)) {
			$this->config->setAppValue('fundus', 'ai_mask', !empty($p['mask']) && $p['mask'] !== 'false' ? '1' : '0');
		}
		if (array_key_exists('skip', $p)) {
			$this->config->setAppValue('fundus', 'ai_skip', (string)json_encode(array_values(array_filter(array_map('strval', (array)$p['skip'])))));
		}
		if (array_key_exists('folders', $p)) {
			$list = is_string($p['folders']) ? (preg_split('/[;\n]+/u', $p['folders']) ?: []) : (array)$p['folders'];
			$list = array_values(array_unique(array_filter(array_map(fn ($f) => ($f = trim(str_replace('\\', '/', (string)$f), " /")) === '' ? '' : '/' . $f, $list))));
			$this->config->setAppValue('fundus', 'ai_folders', (string)json_encode($list));
		}
		return $this->settings();
	}

	private function crypto(): \OCP\Security\ICrypto {
		return \OCP\Server::get(\OCP\Security\ICrypto::class);
	}

	private function key(): string {
		$k = $this->get('key');
		if ($k === '') {
			return '';
		}
		try {
			return $this->crypto()->decrypt($k);
		} catch (\Throwable $e) {
			return '';
		}
	}

	/** The address asked: the admin's, or the provider's own; Anthropic's base or an OpenAI-style base gets its path. */
	public function endpoint(): string {
		$s = $this->settings();
		$url = rtrim($s['url'] !== '' ? $s['url'] : $s['urlDefault'], '/');
		if ($s['provider'] === 'anthropic') {
			return str_ends_with($url, '/messages') ? $url : (str_ends_with($url, '/v1') ? $url . '/messages' : $url . '/v1/messages');
		}
		return str_ends_with($url, '/chat/completions') ? $url : (preg_match('#/v\d+$#', $url) ? $url . '/chat/completions' : $url . '/v1/chat/completions');
	}

	/** In the own network (no internet needed): localhost, private ranges, *.local / *.lan. */
	public static function isLocal(string $url): bool {
		$host = strtolower((string)parse_url($url, PHP_URL_HOST));
		$host = trim($host, '[]');
		if ($host === '' || $host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.lan') || str_ends_with($host, '.home') || str_ends_with($host, '.internal')) {
			return true;
		}
		if (filter_var($host, FILTER_VALIDATE_IP)) {
			return !filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
		}
		return false;
	}

	/** The host named in questions to the admin ("… are sent to api.anthropic.com"). */
	public function host(): string {
		return (string)parse_url($this->endpoint(), PHP_URL_HOST);
	}

	/**
	 * One question. @return array{text: string, in: int, out: int, ms: int}
	 * @throws \RuntimeException with a message for the admin
	 */
	public function ask(string $system, string $user, int $maxOut = 8000, int $timeout = 300): array {
		$s = $this->settings();
		$url = $this->endpoint();
		if (!self::isLocal($url) && !\OCP\Server::get(NetPolicy::class)->allowed()) {
			throw new \RuntimeException('internet off');
		}
		$model = $s['model'] !== '' ? $s['model'] : $s['modelDefault'];
		if ($model === '') {
			throw new \RuntimeException('model');
		}
		$key = $this->key();
		if ($s['provider'] === 'anthropic') {
			if ($key === '' && !self::isLocal($url)) {
				throw new \RuntimeException('key');
			}
			$headers = ['Content-Type' => 'application/json', 'anthropic-version' => '2023-06-01', 'x-api-key' => $key];
			$body = ['model' => $model, 'max_tokens' => $maxOut, 'system' => $system, 'messages' => [['role' => 'user', 'content' => $user]]];
		} else {
			$headers = ['Content-Type' => 'application/json'];
			if ($key !== '') {
				$headers['Authorization'] = 'Bearer ' . $key;
			}
			$body = ['model' => $model, 'max_tokens' => $maxOut, 'messages' => [['role' => 'system', 'content' => $system], ['role' => 'user', 'content' => $user]]];
		}
		$t0 = microtime(true);
		[$code, $raw] = $this->post($url, $headers, (string)json_encode($body, JSON_UNESCAPED_UNICODE), $timeout);
		if ($code === 400 && $s['provider'] === 'openai' && str_contains($raw, 'max_completion_tokens')) {
			// newer OpenAI models take the limit under another name
			unset($body['max_tokens']);
			$body['max_completion_tokens'] = $maxOut;
			[$code, $raw] = $this->post($url, $headers, (string)json_encode($body, JSON_UNESCAPED_UNICODE), $timeout);
		}
		$j = json_decode($raw, true);
		if ($code < 200 || $code >= 300 || !is_array($j)) {
			$why = is_array($j) ? (string)($j['error']['message'] ?? $j['error'] ?? $j['message'] ?? '') : '';
			throw new \RuntimeException(trim('HTTP ' . $code . ' ' . ($why !== '' ? $why : mb_substr(trim(strip_tags($raw)), 0, 200, 'UTF-8'))));
		}
		if ($s['provider'] === 'anthropic') {
			$text = '';
			foreach ((array)($j['content'] ?? []) as $c) {
				if (($c['type'] ?? '') === 'text') {
					$text .= (string)$c['text'];
				}
			}
			$in = (int)($j['usage']['input_tokens'] ?? 0);
			$out = (int)($j['usage']['output_tokens'] ?? 0);
		} else {
			$text = (string)($j['choices'][0]['message']['content'] ?? '');
			$in = (int)($j['usage']['prompt_tokens'] ?? 0);
			$out = (int)($j['usage']['completion_tokens'] ?? 0);
		}
		$this->count($in, $out);
		return ['text' => $text, 'in' => $in, 'out' => $out, 'ms' => (int)round((microtime(true) - $t0) * 1000)];
	}

	private function count(int $in, int $out): void {
		$u = $this->settings()['used'];
		$u['in'] += $in;
		$u['out'] += $out;
		$u['calls'] += 1;
		$this->config->setAppValue('fundus', 'ai_used', (string)json_encode($u));
	}

	/** @return array{0:int,1:string} status and body */
	private function post(string $url, array $headers, string $body, int $timeout): array {
		if ($this->transport !== null) {
			return ($this->transport)($url, $headers, $body, $timeout);
		}
		try {
			$resp = \OCP\Server::get(\OCP\Http\Client\IClientService::class)->newClient()->post($url, [
				'headers' => $headers,
				'body' => $body,
				'timeout' => $timeout,
				'connect_timeout' => 15,
				'http_errors' => false,
				// a model in the own network (Ollama, LM Studio): Nextcloud refuses local addresses otherwise
				'nextcloud' => ['allow_local_address' => self::isLocal($url)],
			]);
			return [(int)$resp->getStatusCode(), (string)$resp->getBody()];
		} catch (\Throwable $e) {
			throw new \RuntimeException($e->getMessage());
		}
	}

	/** "Check the connection": a tiny question. @return array{ok: bool, text: string, ms: int, model: string, host: string} */
	public function test(): array {
		$s = $this->settings();
		$r = $this->ask('Answer with one word.', 'Reply with OK.', 20, 60);
		return ['ok' => true, 'text' => trim($r['text']), 'ms' => $r['ms'], 'model' => $s['model'] !== '' ? $s['model'] : $s['modelDefault'], 'host' => $this->host()];
	}

	/** Mail addresses, IBANs and phone numbers replaced before a text leaves the server (when the admin wants it). */
	public static function mask(string $t): string {
		$t = preg_replace('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu', '[Mail]', $t) ?? $t;
		$t = preg_replace('/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/u', '[IBAN]', $t) ?? $t;
		$t = preg_replace('/(?<![\w.,\/-])(?:\+\d{1,3}[\s\/-]?|\b0)\(?\d{2,5}\)?[\s\/-]?\d{3,}(?:[\s-]?\d{2,})*(?!\w|[.,]\d)/u', '[Telefon]', $t) ?? $t;
		return $t;
	}

	/** The JSON in an answer: also inside ```json … ``` or with words around it. */
	public static function json(string $text): ?array {
		$t = trim($text);
		if (preg_match('/```(?:json)?\s*(.*?)```/su', $t, $m)) {
			$t = trim($m[1]);
		}
		$a = strpos($t, '{');
		$b = strrpos($t, '}');
		if ($a === false || $b === false || $b < $a) {
			return null;
		}
		$j = json_decode(substr($t, $a, $b - $a + 1), true);
		return is_array($j) ? $j : null;
	}
}
