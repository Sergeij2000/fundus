<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Search input as at Google (1.1.1.99, Jo), in English and German:
 *
 *   -word, -"phrase"            leave out
 *   a OR b, a ODER b, a | b      one of them
 *   ( … )                        groups
 *   "a * b"                      * alone in quotes = one or more words (SearchService::phraseRegex)
 *   a AROUND(5) b, a NAHE(5) b   at most 5 words between
 *   100..500                     a number from 100 to 500
 *   intitle:/titel:              in the name or the document title
 *   inurl:/pfad:                 in the path (folders and name)
 *   intext:/text:                in the contents only
 * and these, which take the place of the same filter in the filter menu:
 *   ext:/filetype:/typ:          file type (pdf, docx … or a kind: bild, musik, video …; typ:ocr as the filter "OCR")
 *   site:/ordner:/folder:        folder with its subfolders
 *   after:/nach:, before:/vor:   period (2025, 2025-06, 2025-06-15; date of change)
 *   art:rechnung, typ:invoice     a document type (1.2.6.37, DocTypes) – other words after art:/typ: stay file kinds
 *   von:/from:/absender:         the sender (1.2.6.37)
 *   bereich:/area:               an area: hausverwaltung, handwerker … (1.2.6.38, DocRules)
 *   ablage:/binder:              a filing binder or tab of the user ("Fahrzeuge/B-VF533"), ablage:eingang the inbox (1.2.7.1)
 *
 * The expression is turned into alternatives (OR of ANDs), each a list of conditions with a
 * "not" mark. Plain input (words, phrases, wildcards only) stays as before: 'advanced' false.
 */
class QueryParser {
	/** At most this many alternatives – "(a|b) (c|d) (e|f) …" multiplies */
	public const MAX_BRANCHES = 32;

	private const FIELDS = [
		'intitle' => 'title', 'titel' => 'title', 'title' => 'title',
		'inurl' => 'path', 'pfad' => 'path', 'path' => 'path',
		'intext' => 'text', 'text' => 'text', 'inhalt' => 'text',
	];
	private const OVERRIDES = [
		'ext' => 'ext', 'filetype' => 'ext', 'typ' => 'ext', 'type' => 'ext', 'art' => 'ext',
		'site' => 'folder', 'ordner' => 'folder', 'folder' => 'folder',
		'after' => 'after', 'nach' => 'after', 'seit' => 'after', 'ab' => 'after',
		'before' => 'before', 'vor' => 'before', 'bis' => 'before',
		'von' => 'sender', 'from' => 'sender', 'absender' => 'sender', 'sender' => 'sender',
		'bereich' => 'area', 'area' => 'area',
		'ablage' => 'binder', 'binder' => 'binder',
	];
	/** Words for the kinds of Fundus (filter "Art"); anything else after ext: is a file ending */
	private const KINDS = [
		'pdf' => 'pdf', 'bild' => 'image', 'bilder' => 'image', 'image' => 'image', 'images' => 'image', 'foto' => 'image', 'fotos' => 'image',
		'video' => 'video', 'videos' => 'video', 'musik' => 'audio', 'audio' => 'audio', 'music' => 'audio',
		'office' => 'office', 'dokument' => 'office', 'dokumente' => 'office', 'text' => 'text', 'notiz' => 'text', 'notizen' => 'text',
		'mail' => 'mail', 'email' => 'mail', 'clip' => 'clip', 'clips' => 'clip', 'code' => 'code', 'ordner' => 'folder', 'folder' => 'folder',
	];

	/** @var list<array> */
	private array $toks = [];
	private int $pos = 0;
	private array $over = [];
	private bool $adv = false;

	/**
	 * @return array{advanced:bool, overrides:array, rest:string, branches:list<list<array{not:bool, a:array}>>}
	 *   rest: the input without the parts that take the place of filters (for the plain search) –
	 *   for advanced input the positive words and phrases (for marks and snippets)
	 */
	public function parse(string $q): array {
		$this->toks = $this->lex($q);
		$this->pos = 0;
		$this->over = [];
		$this->adv = false;
		// the filter parts go out first, wherever they stand
		$keep = [];
		foreach ($this->toks as $t) {
			if ($t['t'] === 'over') {
				$this->override($t['f'], $t['v']);
			} else {
				$keep[] = $t;
			}
		}
		$this->toks = $keep;
		foreach ($keep as $t) {
			if (in_array($t['t'], ['or', 'lp', 'rp', 'near', 'not', 'neg', 'field', 'range'], true)) {
				$this->adv = true;
			}
		}
		if (!$this->adv) {
			$rest = implode(' ', array_map(fn ($t) => $t['t'] === 'phrase' ? '"' . $t['v'] . '"' : $t['v'], $keep));
			return ['advanced' => false, 'overrides' => $this->over, 'rest' => $rest, 'branches' => []];
		}
		$tree = $this->parseOr();
		while ($this->pos < count($this->toks)) {   // a ")" too many: the rest as AND
			$this->pos++;
			$more = $this->parseOr();
			if ($more !== null) {
				$tree = $tree === null ? $more : ['and', [$tree, $more]];
			}
		}
		$branches = $tree === null ? [] : $this->dnf($this->pushNot($tree, false));
		$pos = [];
		foreach ($branches as $b) {
			foreach ($b as $lit) {
				if (!$lit['not']) {
					foreach ($this->plainOf($lit['a']) as $x) {
						$pos[$x] = true;
					}
				}
			}
		}
		return ['advanced' => true, 'overrides' => $this->over, 'rest' => implode(' ', array_keys($pos)), 'branches' => $branches];
	}

	/** Words and phrases of a condition, as typed (for marks and snippets) */
	private function plainOf(array $a): array {
		return match ($a['k']) {
			'word' => [$a['v']],
			'phrase' => ['"' . $a['v'] . '"'],
			'field' => [$a['phrase'] ? '"' . $a['v'] . '"' : $a['v']],
			'near' => [$a['a'], $a['b']],
			default => [],
		};
	}

	private function lex(string $q): array {
		$out = [];
		$q = trim($q);
		$n = mb_strlen($q, 'UTF-8');
		$i = 0;
		$quote = '"„“”«»';
		while ($i < $n) {
			$c = mb_substr($q, $i, 1, 'UTF-8');
			if (preg_match('/\s/u', $c)) {
				$i++;
				continue;
			}
			if ($c === '(' || $c === ')') {
				$out[] = ['t' => $c === '(' ? 'lp' : 'rp'];
				$i++;
				continue;
			}
			if ($c === '|') {
				$out[] = ['t' => 'or'];
				$i++;
				continue;
			}
			// one piece up to a space, a bracket or a "|" – text in quotes as a whole
			$j = $i;
			$s = '';
			$phrase = null;
			while ($j < $n) {
				$d = mb_substr($q, $j, 1, 'UTF-8');
				if (mb_strpos($quote, $d) !== false) {
					$k = $j + 1;
					$p = '';
					while ($k < $n && mb_strpos($quote, mb_substr($q, $k, 1, 'UTF-8')) === false) {
						$p .= mb_substr($q, $k, 1, 'UTF-8');
						$k++;
					}
					$phrase = $p;
					$j = min($n, $k + 1);
					break;
				}
				if (preg_match('/[\s()|]/u', $d)) {
					break;
				}
				$s .= $d;
				$j++;
			}
			// AROUND(5) / NAHE(5): the bracket belongs to it
			if ($phrase === null && preg_match('/^(AROUND|NAHE)$/u', $s) && preg_match('/^\((\d{1,3})\)/u', mb_substr($q, $j, 6, 'UTF-8'), $m)) {
				$out[] = ['t' => 'near', 'n' => (int)$m[1]];
				$i = $j + strlen($m[0]);
				continue;
			}
			$i = max($j, $i + 1);
			// "-(a b)": the whole group left out
			if ($phrase === null && $s === '-' && mb_substr($q, $j, 1, 'UTF-8') === '(') {
				$out[] = ['t' => 'neg'];
				continue;
			}
			$out[] = $this->piece($s, $phrase);
		}
		return $out;
	}

	private function piece(string $s, ?string $phrase): array {
		if ($phrase === null && in_array($s, ['OR', 'ODER'], true)) {
			return ['t' => 'or'];
		}
		$not = false;
		if (str_starts_with($s, '-') && ($phrase !== null || mb_strlen($s, 'UTF-8') > 1)) {
			$not = true;
			$s = mb_substr($s, 1, null, 'UTF-8');
		}
		$t = ['t' => 'word', 'v' => $s];
		if (preg_match('/^([\p{L}]+):(.*)$/u', $s, $m) && ($phrase !== null || $m[2] !== '')) {
			$key = mb_strtolower($m[1], 'UTF-8');
			$val = $phrase ?? $m[2];
			if (isset(self::OVERRIDES[$key])) {
				return ['t' => 'over', 'f' => self::OVERRIDES[$key], 'v' => $val];
			}
			if (isset(self::FIELDS[$key])) {
				$t = ['t' => 'field', 'a' => ['k' => 'field', 'f' => self::FIELDS[$key], 'v' => $val, 'phrase' => $phrase !== null]];
				return $not ? ['t' => 'not', 'x' => $t] : $t;
			}
		}
		if ($phrase !== null) {
			$t = ['t' => 'phrase', 'v' => $s === '' ? $phrase : $s . ' ' . $phrase];
		} elseif (self::isMail($s)) {
			// a mail address (1.1.8.27, Jo): always as a whole, as if in quotes
			$t = ['t' => 'phrase', 'v' => $s];
		} elseif (preg_match('/^(\d+(?:[.,]\d+)?)\.\.(\d+(?:[.,]\d+)?)$/u', $s, $m)) {
			$lo = (float)str_replace(',', '.', $m[1]);
			$hi = (float)str_replace(',', '.', $m[2]);
			$t = ['t' => 'range', 'a' => ['k' => 'range', 'lo' => min($lo, $hi), 'hi' => max($lo, $hi)]];
		}
		return $not ? ['t' => 'not', 'x' => $t] : $t;
	}

	/** A mail address ("name@example.com"). */
	public static function isMail(string $s): bool {
		// wildcards inside or at it stay possible (1.1.8.28, Jo): "hans*@example.com", "*@example.*", "h?ns@…"
		return (bool)preg_match('/^[\p{L}\p{N}._%+\-*?]+@(?:\*|[\p{L}\p{N}\-*?]+(?:\.[\p{L}\p{N}\-*?]+)*(?:\.(?:\p{L}{2,}|\*)|\*))$/u', $s)
			&& preg_match('/[\p{L}\p{N}]/u', $s);
	}

	private function override(string $f, string $v): void {
		$v = trim($v);
		if ($v === '') {
			return;
		}
		if ($f === 'ext') {
			foreach (preg_split('/[,;]+/u', mb_strtolower($v, 'UTF-8')) ?: [] as $x) {
				$x = ltrim(trim($x), '.');
				if ($x === '') {
					continue;
				}
				if (DocTypes::typeOf($x) !== null && !isset(self::KINDS[$x])) {
					$this->over['doctypes'][] = DocTypes::typeOf($x);   // a document type (1.2.6.37)
				} elseif ($x === 'ocr') {
					// a condition as the filter "OCR" (1.1.1.107): the kind from the filter stays
					$this->over['conds'][] = 'ocr';
				} elseif (isset(self::KINDS[$x])) {
					$this->over['kinds'][] = self::KINDS[$x];
				} else {
					$this->over['ext'][] = $x;
				}
			}
			return;
		}
		if ($f === 'area') {
			$a = DocTypes::areaOf($v);
			if ($a !== null) {
				$this->over['areas'][] = $a;   // 1.2.6.38
			}
			return;
		}
		if ($f === 'sender') {
			$this->over['sender'] = $v;   // 1.2.6.37
			return;
		}
		if ($f === 'binder') {
			$this->over['binder'] = $v;   // 1.2.7.1
			return;
		}
		if ($f === 'folder') {
			$this->over['folder'] = '/' . trim(str_replace('\\', '/', $v), '/');
			return;
		}
		$d = self::date($v, $f === 'before');
		if ($d !== null) {
			$this->over[$f === 'before' ? 'to' : 'from'] = $d;
		}
	}

	/** 2025 / 2025-06 / 2025-06-15 (also 15.06.2025, 06.2025) → a day; "before" means the day before it */
	public static function date(string $v, bool $before): ?string {
		$v = trim($v);
		if (preg_match('/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/', $v, $m)) {
			$v = sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
		} elseif (preg_match('/^(\d{1,2})\.(\d{4})$/', $v, $m)) {
			$v = sprintf('%04d-%02d', $m[2], $m[1]);
		}
		if (preg_match('/^\d{4}$/', $v)) {
			$v .= '-01-01';
		} elseif (preg_match('/^(\d{4})-(\d{1,2})$/', $v, $m)) {
			$v = sprintf('%04d-%02d-01', $m[1], $m[2]);
		} elseif (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $v, $m)) {
			$v = sprintf('%04d-%02d-%02d', $m[1], $m[2], $m[3]);
		} else {
			return null;
		}
		$t = strtotime($v . ' 12:00:00');
		if ($t === false) {
			return null;
		}
		// before:2025 = up to the end of 2024, as at Google
		return date('Y-m-d', $before ? $t - 86400 : $t);
	}

	// ---- expression: or := and (OR and)* ; and := unary+ ; unary := NOT unary | ( or ) | atom

	private function peek(): ?array {
		return $this->toks[$this->pos] ?? null;
	}

	private function parseOr(): ?array {
		$parts = [];
		$a = $this->parseAnd();
		if ($a !== null) {
			$parts[] = $a;
		}
		while (($t = $this->peek()) !== null && $t['t'] === 'or') {
			$this->pos++;
			$b = $this->parseAnd();
			if ($b !== null) {
				$parts[] = $b;
			}
		}
		return $parts === [] ? null : (count($parts) === 1 ? $parts[0] : ['or', $parts]);
	}

	private function parseAnd(): ?array {
		$parts = [];
		while (($t = $this->peek()) !== null && $t['t'] !== 'or' && $t['t'] !== 'rp') {
			if ($t['t'] === 'near') {
				$this->pos++;
				$prev = array_pop($parts);
				$next = $this->parseUnary();
				$pa = is_array($prev) && $prev[0] === 'atom' && $prev[1]['k'] === 'word' ? $prev[1]['v'] : null;
				$pb = is_array($next) && $next[0] === 'atom' && $next[1]['k'] === 'word' ? $next[1]['v'] : null;
				if ($pa !== null && $pb !== null) {
					$parts[] = ['atom', ['k' => 'near', 'a' => $pa, 'b' => $pb, 'n' => $t['n']]];
				} else {
					foreach ([$prev, $next] as $x) {
						if ($x !== null) {
							$parts[] = $x;
						}
					}
				}
				continue;
			}
			$u = $this->parseUnary();
			if ($u !== null) {
				$parts[] = $u;
			}
		}
		return $parts === [] ? null : (count($parts) === 1 ? $parts[0] : ['and', $parts]);
	}

	private function parseUnary(): ?array {
		$t = $this->peek();
		if ($t === null) {
			return null;
		}
		$this->pos++;
		switch ($t['t']) {
			case 'lp':
				$x = $this->parseOr();
				if (($r = $this->peek()) !== null && $r['t'] === 'rp') {
					$this->pos++;
				}
				return $x;
			case 'not':
				$x = $this->atomOf($t['x']);
				return $x === null ? null : ['not', $x];
			case 'neg':
				$x = $this->parseUnary();
				return $x === null ? null : ['not', $x];
			case 'rp':
			case 'or':
				return null;
			default:
				return $this->atomOf($t);
		}
	}

	private function atomOf(array $t): ?array {
		return match ($t['t']) {
			'word' => $t['v'] === '' ? null : ['atom', ['k' => 'word', 'v' => $t['v']]],
			'phrase' => trim($t['v']) === '' ? null : ['atom', ['k' => 'phrase', 'v' => trim($t['v'])]],
			'field', 'range' => ['atom', $t['a']],
			default => null,
		};
	}

	private function pushNot(array $n, bool $neg): array {
		return match ($n[0]) {
			'not' => $this->pushNot($n[1], !$neg),
			'and' => [$neg ? 'or' : 'and', array_map(fn ($x) => $this->pushNot($x, $neg), $n[1])],
			'or' => [$neg ? 'and' : 'or', array_map(fn ($x) => $this->pushNot($x, $neg), $n[1])],
			default => ['lit', ['not' => $neg, 'a' => $n[1]]],
		};
	}

	/** @return list<list<array{not:bool, a:array}>> */
	private function dnf(array $n): array {
		if ($n[0] === 'lit') {
			return [[$n[1]]];
		}
		if ($n[0] === 'or') {
			$out = [];
			foreach ($n[1] as $x) {
				foreach ($this->dnf($x) as $b) {
					$out[] = $b;
					if (count($out) >= self::MAX_BRANCHES) {
						return $out;
					}
				}
			}
			return $out;
		}
		$out = [[]];
		foreach ($n[1] as $x) {
			$next = [];
			foreach ($out as $a) {
				foreach ($this->dnf($x) as $b) {
					$next[] = array_merge($a, $b);
					if (count($next) >= self::MAX_BRANCHES) {
						break 2;
					}
				}
			}
			$out = $next;
		}
		return $out;
	}
}
