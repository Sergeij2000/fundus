<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * JOINED WORDS (1.3.6.9, Jo: '"Bank" AND "Name" AND ("statement" OR "deposit statement" OR "annual accounts")' is to put all three kinds of paper into
 * the same place). The part of BinderService for it.
 *
 * RULES
 *  1. One language: what the search field understands (QueryParser) – OR/ODER/|, brackets, quotes, "-" for "not", words side by side for AND. AND/UND may
 *     be written; the search passes over it, so does this.
 *  2. A joined entry stands where a word may stand: among the words of a binder's rules (one of them is enough, as ever), and as the mark 'find' of a
 *     lesson, when a paper is filed out of such a search. The matching is one: wordSet(), headHits() and packWord() come here first.
 *  3. Its words are looked for as the other rule words: in name, title and the beginning of the text, whole words with their endings. Joined with
 *     others a word is no weak sign any more ("in doubt" does not ask for a second one).
 *  4. Not every rule with "UND" in it is joined: a company in capitals ("MUSTER UND SOHN") or a bracket ("Hauptstr. 9 (links)") stays a plain word.
 *     It takes OR, two quoted parts, or AND in a text that is not all capitals.
 *  5. Search parts that name no words (typ:, ordner:, 100..500) are left out; of titel:/text: the word counts.
 * Tests: server/binder_joined.php, ui/nc_refile.js
 */
trait BinderJoined {
	/** @var array<string,list<array{0:list<string>,1:list<string>}>> the entry => its alternatives: [words that must be there, words that must not] */
	private array $joinedMem = [];

	/** Rule 4. */
	public static function isJoined(string $w): bool {
		if (preg_match('/(?:^|[\s)"“”»])(?:ODER|OR|\|)(?:[\s("„“«]|$)/u', $w) === 1 && preg_match('/\p{Ll}/u', $w) === 1) {
			return true;
		}
		if (preg_match_all('/["„“”«»][^"„“”«»]+["„“”«»]/u', $w) >= 2) {
			return true;
		}
		return preg_match('/(?:^|[\s)"“”»])(?:UND|AND)(?:[\s("„“«]|$)/u', $w) === 1 && preg_match('/\p{Ll}/u', $w) === 1;
	}

	/** Without what names no words, for keeping (rule 5). */
	public static function joinedOf(string $q): string {
		$q = preg_replace('/(?<!\S)-?(?:ext|filetype|typ|type|art|site|ordner|folder|after|nach|seit|ab|since|before|vor|bis|until|von|from|absender|sender|ablage|binder|filing):(?:"[^"]*"|\S+)/iu', ' ', $q) ?? $q;
		return trim((string)preg_replace('/\s+/u', ' ', $q));
	}

	private function alternatives(string $w): array {
		if (isset($this->joinedMem[$w])) {
			return $this->joinedMem[$w];
		}
		$q = preg_replace('/(?<=^|[\s)"“”»])(?:UND|AND)(?=[\s("„“«]|$)/u', ' ', $w) ?? $w;
		$p = (new QueryParser())->parse($q);
		$branches = $p['branches'];
		if (!$p['advanced']) {   // only words and quoted parts side by side
			preg_match_all('/["„“”«»]([^"„“”«»]+)["„“”«»]|(\S+)/u', $q, $m);
			$branches = [array_map(fn ($a, $b) => ['not' => false, 'a' => ['k' => 'word', 'v' => $a !== '' ? $a : $b]], $m[1], $m[2])];
		}
		$out = [];
		foreach ($branches as $b) {
			$yes = [];
			$no = [];
			foreach ($b as $l) {
				$a = $l['a'];
				foreach ($a['k'] === 'near' ? [$a['a'], $a['b']] : (isset($a['v']) ? [(string)$a['v']] : []) as $v) {
					if (preg_match('/[\p{L}\p{N}]/u', $v) && $this->tokenizer->words($v) !== []) {
						$l['not'] ? $no[] = $v : $yes[] = $v;
					}
				}
			}
			if ($yes !== []) {   // "everything but …" is no rule
				$out[] = [array_values(array_unique($yes)), array_values(array_unique($no))];
			}
		}
		return $this->joinedMem[$w] = $out;
	}

	/** The entries of $u a joined entry holds for. @return array<int,true> */
	private function joinedSet(string $w, array $u): array {
		$out = [];
		$head = $this->filingHow()['where'] !== 'all';
		$has = function (string $v, array $in) use ($head): array {
			$c = $in === [] ? [] : $this->wordSet($v, $in);
			if ($c === [] || (!$head && count($this->tokenizer->words($v)) < 2)) {
				return $c;
			}
			if ($head) {
				return array_map(fn () => true, $this->headHits($v, $c));
			}
			// the whole text counts: several words have to stand side by side in it
			$hits = [];
			foreach (array_chunk(array_keys($c), 100) as $some) {
				$docs = $this->store->docs($some);
				$text = $this->store->contents($some);
				foreach ($some as $f) {
					if (Alike::has(Alike::norm(($docs[$f]['name'] ?? '') . "\n" . ($docs[$f]['title'] ?? '')) . Alike::norm((string)($text[$f] ?? '')), $v)) {
						$hits[$f] = true;
					}
				}
			}
			return $hits;
		};
		foreach ($this->alternatives($w) as [$yes, $no]) {
			$set = $u;
			foreach ($yes as $v) {
				$set = array_intersect_key($set, $has($v, $set));
			}
			foreach ($no as $v) {
				$set = array_diff_key($set, $has($v, $set));
			}
			$out += array_map(fn () => true, $set);
		}
		return $out;
	}

	/** Those it may hold for, from the index alone: rather too many than too few (packWord()). */
	private function joinedPack(string $w): string {
		$all = [];
		foreach ($this->alternatives($w) as [$yes]) {
			$set = null;
			foreach ($yes as $v) {
				$have = self::unpackPart($this->packWord($v), 0, PHP_INT_MAX - 1);
				$set = $set === null ? $have : array_intersect_key($set, $have);
			}
			$all += $set ?? [];
		}
		$all = array_keys($all);
		sort($all);
		$out = '';
		foreach (array_chunk($all, 5000) as $some) {
			$out .= pack('q*', ...$some);
		}
		return $out;
	}
}
