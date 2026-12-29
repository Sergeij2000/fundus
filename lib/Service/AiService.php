<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * An AI reached over its API (1.2.7.15, Jo): Anthropic's Messages API or any OpenAI-compatible one – which also
 * covers local models (Ollama, LM Studio, llama.cpp …). The settings are on the admin page. The key is kept encrypted (Nextcloud's ICrypto). An address on the internet obeys the
 * main switch "Allow internet services"; one in the own network (localhost and the private address ranges) does not.

 *
 * THE CONNECTION ALONE (1.3.6.12, Jo: "the AI's proposals for the filing have not proved themselves. Remove them, but leave the connection
 * to an AI built in for later purposes"). Nothing in Fundus asks the AI now but "Check the connection" (test()). For whatever comes later:
 *  - ask() is the one door: it checks the switch, the address and the key, counts what was used, and says why it failed.
 *  - json(), withoutThoughts(), mask() belong to it: an answer as data, without a model's thoughts, personal numbers out of what is sent.
 *  - What the admin once kept from the AI is still stored (ai_mask, ai_folders, ai_skip) and in settings(), though no page shows it while
 *    nothing is sent: whoever sends documents again MUST obey it and show it there.
 */
class AiService {
	public const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
	public const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
	public const ANTHROPIC_MODEL = 'claude-sonnet-5-5';

	/** @var ?callable(string $url, array $headers, string $body, int $timeout, string $method): array{0:int,1:string} for the tests */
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
		BinderTemplate::carrySkip($this->config);   // what is kept from the AI stays kept from it in the seven binders (1.3.6.11)
		return [
			'on' => $this->get('on', '0') === '1',
			'provider' => $provider,
			'url' => $this->get('url'),
			'urlDefault' => $provider === 'openai' ? self::OPENAI_URL : self::ANTHROPIC_URL,
			'model' => $this->get('model'),
			'modelDefault' => $provider === 'openai' ? '' : self::ANTHROPIC_MODEL,
			'hasKey' => $this->get('key') !== '',
			// the models the provider named at the last "Check the connection" (1.2.7.16): the choice under "Model"
			'models' => array_values(array_filter((array)(json_decode($this->get('models', '[]'), true) ?: []), fn ($m) => is_array($m) && !self::isEmbedding((string)($m['id'] ?? '')))),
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
			$prov = $p['provider'] === 'openai' ? 'openai' : 'anthropic';
			if ($prov !== $this->get('provider', 'anthropic')) {
				// another provider: its models are others
				$this->config->setAppValue('fundus', 'ai_models', '[]');
				$this->config->setAppValue('fundus', 'ai_model', '');
			}
			$this->config->setAppValue('fundus', 'ai_provider', $prov);
		}
		if (array_key_exists('url', $p)) {
			$url = trim((string)$p['url']);
			if ($url !== '' && !preg_match('#^https?://[^\s]+$#i', $url)) {
				throw new \InvalidArgumentException('url');
			}
			if ($url !== $this->get('url')) {
				$this->config->setAppValue('fundus', 'ai_models', '[]');   // another server: asked anew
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
		if ($code === 400 && $maxOut > 8192 && preg_match('/max_(?:completion_)?tokens|maximum.*tokens|too (?:many|large)/i', $raw) && !str_contains($raw, 'max_completion_tokens')) {
			// a provider with a lower ceiling for the answer: once more with a common one (1.2.7.33)
			$maxOut = 8192;
			if (isset($body['max_tokens'])) {
				$body['max_tokens'] = $maxOut;
			}
			[$code, $raw] = $this->post($url, $headers, (string)json_encode($body, JSON_UNESCAPED_UNICODE), $timeout);
		}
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
			$cut = ($j['stop_reason'] ?? '') === 'max_tokens';
		} else {
			$text = (string)($j['choices'][0]['message']['content'] ?? '');
			$in = (int)($j['usage']['prompt_tokens'] ?? 0);
			$out = (int)($j['usage']['completion_tokens'] ?? 0);
			$cut = ($j['choices'][0]['finish_reason'] ?? '') === 'length';
		}
		// thinking models (GLM, Qwen, DeepSeek …; 1.2.7.33, Jo: "no JSON in the answer" with GLM-5.3): their thoughts
		// may come in the answer itself, between <think> tags – braces in them are no answer
		$text = self::withoutThoughts($text);
		$this->count($in, $out);
		return ['text' => $text, 'in' => $in, 'out' => $out, 'cut' => $cut, 'ms' => (int)round((microtime(true) - $t0) * 1000)];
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
		return $this->send('POST', $url, $headers, $body, $timeout);
	}

	/** @return array{0:int,1:string} status and body */
	private function send(string $method, string $url, array $headers, string $body, int $timeout): array {
		if ($this->transport !== null) {
			return ($this->transport)($url, $headers, $body, $timeout, $method);
		}
		try {
			$client = \OCP\Server::get(\OCP\Http\Client\IClientService::class)->newClient();
			$opts = [
				'headers' => $headers,
				'body' => $body,
				'timeout' => $timeout,
				'connect_timeout' => 15,
				'http_errors' => false,
				// a model in the own network (Ollama, LM Studio): Nextcloud refuses local addresses otherwise
				'nextcloud' => ['allow_local_address' => self::isLocal($url)],
			];
			if ($method === 'GET') {
				unset($opts['body']);
			}
			$resp = $method === 'GET' ? $client->get($url, $opts) : $client->post($url, $opts);
			return [(int)$resp->getStatusCode(), (string)$resp->getBody()];
		} catch (\Throwable $e) {
			throw new \RuntimeException($e->getMessage());
		}
	}

	/**
	 * "Check the connection" (1.2.7.16, Jo: the model to be chosen from a list): the provider's models asked for and
	 * kept; then – with a model chosen, or the default one among them – a tiny question.
	 * @return array{ok: bool, text: string, ms: int, model: string, host: string, models: list<array{id:string,name:string}>}
	 */
	public function test(): array {
		$models = $this->models();
		$this->config->setAppValue('fundus', 'ai_models', (string)json_encode($models, JSON_UNESCAPED_UNICODE));
		$s = $this->settings();
		$ids = array_column($models, 'id');
		if ($s['model'] === '' && $s['modelDefault'] !== '' && in_array($s['modelDefault'], $ids, true)) {
			$this->config->setAppValue('fundus', 'ai_model', $s['modelDefault']);   // the provider's own default: chosen
			$s = $this->settings();
		}
		$model = $s['model'] !== '' ? $s['model'] : '';
		if ($model === '') {
			// nothing to ask with yet: the list is the answer
			return ['ok' => true, 'text' => '', 'ms' => 0, 'model' => '', 'host' => $this->host(), 'models' => $models];
		}
		$r = $this->ask('Answer with one word.', 'Reply with OK.', 20, 60);
		return ['ok' => true, 'text' => trim($r['text']), 'ms' => $r['ms'], 'model' => $model, 'host' => $this->host(), 'models' => $models];
	}

	/** The address listing the models: …/v1/models for both kinds of API. */
	public function modelsEndpoint(): string {
		$e = $this->endpoint();
		return (string)preg_replace('#/(messages|chat/completions)$#', '/models', $e);
	}

	/** The provider's models, newest first as it names them. @return list<array{id:string,name:string}> */
	public function models(): array {
		$s = $this->settings();
		$url = $this->modelsEndpoint();
		if (!self::isLocal($url) && !\OCP\Server::get(NetPolicy::class)->allowed()) {
			throw new \RuntimeException('internet off');
		}
		$key = $this->key();
		if ($s['provider'] === 'anthropic') {
			if ($key === '' && !self::isLocal($url)) {
				throw new \RuntimeException('key');
			}
			$headers = ['anthropic-version' => '2023-06-01', 'x-api-key' => $key];
			$url .= '?limit=1000';
		} else {
			$headers = $key !== '' ? ['Authorization' => 'Bearer ' . $key] : [];
		}
		[$code, $raw] = $this->send('GET', $url, $headers, '', 30);
		$j = json_decode($raw, true);
		if ($code < 200 || $code >= 300 || !is_array($j)) {
			$why = is_array($j) ? (string)($j['error']['message'] ?? $j['error'] ?? $j['message'] ?? '') : '';
			throw new \RuntimeException(trim('HTTP ' . $code . ' ' . ($why !== '' ? $why : mb_substr(trim(strip_tags($raw)), 0, 200, 'UTF-8'))));
		}
		$out = [];
		// Anthropic and OpenAI-style: {data: [{id, display_name?}]}; Ollama's own list: {models: [{name}]}
		foreach ((array)($j['data'] ?? $j['models'] ?? []) as $m) {
			$id = (string)($m['id'] ?? $m['name'] ?? $m['model'] ?? '');
			if ($id === '' || isset($out[$id])) {
				continue;
			}
			// embedding models cannot answer questions
			if (self::isEmbedding($id) || ($m['type'] ?? '') === 'embeddings') {
				continue;
			}
			$out[$id] = ['id' => $id, 'name' => (string)($m['display_name'] ?? $id)];
		}
		if ($out === []) {
			throw new \RuntimeException('no models');
		}
		return array_values($out);
	}

	/** Mail addresses, IBANs and phone numbers replaced before a text leaves the server (when the admin wants it). */
	public static function mask(string $t): string {
		$t = preg_replace('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu', '[Mail]', $t) ?? $t;
		$t = preg_replace('/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/u', '[IBAN]', $t) ?? $t;
		$t = preg_replace('/(?<![\w.,\/-])(?:\+\d{1,3}[\s\/-]?|\b0)\(?\d{2,5}\)?[\s\/-]?\d{3,}(?:[\s-]?\d{2,})*(?!\w|[.,]\d)/u', '[Telefon]', $t) ?? $t;
		return $t;
	}

	/** The JSON in an answer: also inside ```json … ``` or with words around it. */
	/**
	 * A model that turns text into numbers for similarity search and cannot answer (1.2.7.34, Jo: "BAAI/bge-m3" in the
	 * choice): "embed" in the name, or one of the known embedding families (BGE, E5, GTE, Nomic, Jina, MiniLM, mpnet …).
	 */
	public static function isEmbedding(string $id): bool {
		$base = strtolower(basename(str_replace(':', '/', $id)));
		return (bool)preg_match('/embed/i', $id)
			|| (bool)preg_match('/^(bge|e5|multilingual-e5|gte|nomic|jina|mxbai|snowflake-arctic|minilm|all-minilm|mpnet|all-mpnet|paraphrase|sentence|stella|instructor|granite-embedding|qwen\d*(?:\.\d+)?-embedding|bce|m3e|colbert|rerank)/', $base)
			|| (bool)preg_match('/(^|[\/_-])(rerank|reranker)([\/_-]|$)/i', $id);
	}

	/** An answer without the thoughts a thinking model wrote before it (<think>…</think>; unclosed: all thought). */
	public static function withoutThoughts(string $text): string {
		$t = preg_replace('/<(think|thinking|reasoning)>.*?<\/\1>/su', '', $text) ?? $text;
		if (preg_match('/<(think|thinking|reasoning)>/u', $t, $m, PREG_OFFSET_CAPTURE)) {
			$t = substr($t, 0, $m[0][1]);   // thinking that never ended: no answer after it
		}
		$t = preg_replace('/^.*?<\/(think|thinking|reasoning)>/su', '', $t) ?? $t;   // only the end tag sent
		return trim($t);
	}

	/**
	 * The JSON object in an answer (1.2.7.33: more robust): a code block first; otherwise every complete object in
	 * the text, the last one that is valid (an answer may name an example before it) – strings and nesting respected.
	 */
	public static function json(string $text): ?array {
		$t = trim(self::withoutThoughts($text));
		if (preg_match_all('/```(?:json)?\s*(.*?)```/su', $t, $mm)) {
			foreach (array_reverse($mm[1]) as $block) {
				$j = json_decode(trim($block), true);
				if (is_array($j)) {
					return $j;
				}
			}
		}
		$a = strpos($t, '{');
		$b = strrpos($t, '}');
		if ($a !== false && $b !== false && $b > $a) {
			$j = json_decode(substr($t, $a, $b - $a + 1), true);
			if (is_array($j)) {
				return $j;
			}
		}
		// the top-level objects one by one
		$found = null;
		$len = strlen($t);
		for ($i = 0; $i < $len; $i++) {
			if ($t[$i] !== '{') {
				continue;
			}
			$depth = 0;
			$inStr = false;
			for ($k = $i; $k < $len; $k++) {
				$c = $t[$k];
				if ($inStr) {
					if ($c === '\\') {
						$k++;
					} elseif ($c === '"') {
						$inStr = false;
					}
				} elseif ($c === '"') {
					$inStr = true;
				} elseif ($c === '{') {
					$depth++;
				} elseif ($c === '}' && --$depth === 0) {
					$j = json_decode(substr($t, $i, $k - $i + 1), true);
					if (is_array($j)) {
						$found = $j;
						$i = $k;
					}
					break;
				}
			}
		}
		return $found;
	}
}
