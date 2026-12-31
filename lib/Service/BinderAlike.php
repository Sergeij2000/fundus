<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;

/**
 * FILING BY EXAMPLE (1.3.6.7, Jo: "everybody organises his binders in another way … where something belongs is decided only when the first
 * document is filed by hand; after that all others for which the same holds are to go there"). The part of BinderService for it.
 *
 * The reader puts ONE paper where it belongs. Fundus finds out by itself what its fellows are and takes them along; he judges papers ("does not
 * belong here"), never criteria. Turned down by Jo: naming fields and roles ("customer number", "date" …) – "thought from the programmer's side".
 *
 * RULES
 *  1. What was learned is kept with the binder's rules: 'like' – a list of patterns (Alike: marks that must ALL hold), one per lesson;
 *     'unlike' – patterns that do not belong here any more, because their papers were filed somewhere else.
 *  2. 'like' holds whatever the rules of the binders above say (those are cut with each other: levelSet), and beside the binder's own words.
 *     'unlike' takes from the binder and all below it, also from what 'like' brings. Marks by hand (fundus_binder_doc) win over both.
 *  3. The paper itself is put there by hand, its fellows by the pattern – so those to come follow by themselves.
 *  4. Only those go along that lie where the paper lay (its binders, or the inbox). What has its place elsewhere stays there and is marked as
 *     not belonging here.
 *  5. Moved out of a binder: what stood there by its rules gets an 'unlike' there, so the old rule does not bring them back, nor the next ones.
 *     Filed back later, that 'unlike' goes again.
 *  6. When the paper lies under a pattern learned for ANOTHER binder ("the bill of the left flat among those of the right one"), nothing is
 *     moved along: the two are shown side by side and the reader taps what tells them apart (differ()). That mark joins both patterns.
 *  7. "Does not belong here": first a mark is looked for that the others have and this one has not; only when it would cost others as well
 *     (more than a fifth) the paper is just marked as out. "Belongs here too": marks it does not have go.
 *  8. Every step can be taken back whole: rules and marks by hand as they were are kept until the next filing (user setting filing_undo). A
 *     correction (other marks, one out, one in) is the step taken back and done anew – so nothing is ever half corrected.
 *  9. Pictures never go along; clips only when the paper itself is one.
 * 10. Marks have a place (1.3.6.7, Jo): what stands together at the top must stand together at the top of the others, too (Alike::placed()). A paper
 *     without the marks at their places is none of them – until the reader says it belongs here: then the places are given up, not the words.
 * 11. A year can be marked as what changes: read at that spot on every paper, it leads into tabs by year below the binder – the reader's own tab of
 *     that name, else one made by itself. No year found there: the paper stays in the binder itself, nothing is guessed from the file's date.
 *     Only papers of the lesson go into such tabs; the others in the binder stay as they are. Filed into a tab called "2024", a paper with
 *     that year on it teaches the same for the binder above.
 * 12. The words the paper was searched and found with (1.3.6.9, Jo) are marked from the start – 'also': beside the guess, never in place of it, and
 *     anywhere on the paper. The reader sees them and can take them away.
 * 13. The paper itself lies at the place it was put to and at no other, whatever rules or lessons say: a tab below with a rule for it kept it when it
 *     was put into the binder above (1.3.6.9). Only a tab for its year may hold it (rule 11).
 * 14. Templates carry no lessons (BinderTemplate): they hold what stands on somebody's papers.
 * Tests: server/alike.php, server/binder_alike.php, ui/place.js, ui/nc_place.js
 */
trait BinderAlike {
	/** @var array<int,string> file id => name, title, subject and beginning of the text, as Alike::norm() makes it (one part, one request) */
	private array $normOf = [];
	/** @var array<int,array{0:string,1:string}> file id => [name and title, beginning of the text] as written */
	private array $rawOf = [];

	/** @return array<int,string> */
	private function norms(array $ids): array {
		$miss = array_values(array_filter($ids, fn ($f) => !isset($this->normOf[$f])));
		if (count($this->normOf) + count($miss) > 4000) {
			$this->normOf = [];
			$miss = $ids;
		}
		foreach (array_chunk($miss, 500) as $some) {
			foreach ($this->raws($some) as $f => [$top, $text]) {
				$this->normOf[$f] = Alike::norm($top) . Alike::norm($text);
			}
			$this->rawOf = [];
		}
		return array_intersect_key($this->normOf, array_flip($ids));
	}

	/** The words of the text alone, from norms(): the title and the name have no place on the paper. @return list<string> */
	private static function textOf(string $norm): array {
		return Alike::words(substr($norm, (int)strpos($norm, '  ')));   // norms() joins two normed parts: the only double space
	}

	/** @return array<int,array{0:string,1:string}> */
	private function raws(array $ids): array {
		$miss = array_values(array_filter($ids, fn ($f) => !isset($this->rawOf[$f])));
		if ($miss !== []) {
			$docs = $this->store->docs($miss);
			$heads = $this->store->heads($miss, Alike::HEAD, false);
			$cls = $this->store->classesOf($miss);
			foreach ($miss as $f) {
				$name = (string)preg_replace('/\.[A-Za-z0-9]{1,5}$/', '', (string)($docs[$f]['name'] ?? ''));
				$this->rawOf[$f] = [strtr($name, ['_' => ' ']) . "\n" . (string)($docs[$f]['title'] ?? '') . "\n" . (string)($cls[$f][3] ?? ''), Alike::page(TextSound::usable((string)($heads[$f] ?? '')))];
			}
		}
		return array_intersect_key($this->rawOf, array_flip($ids));
	}

	/** The entries of $u a pattern holds for. @return array<int,true> */
	private function alikeSet(array $p, array $u): array {
		$set = null;
		$cut = function (array $have) use (&$set): void {
			$set = $set === null ? $have : array_intersect_key($set, $have);
		};
		$text = [];
		foreach (Alike::must($p['m']) as [$k, $v]) {
			if ($k === 'doc') {
				$cut(array_intersect_key($u, [(int)$v => 1]));
			} elseif ($k === 'find') {
				$cut($this->wordSet($v, $set === null ? $u : array_intersect_key($u, $set)));
			} elseif ($k === 'type') {
				$cut(array_filter($u, fn ($d) => $d['doctype'] === $v));
			} elseif ($k === 'sender') {
				$want = DocTypes::sameName($v);
				$cut(array_filter($set === null ? $u : array_intersect_key($u, $set), fn ($d) => $want !== '' && str_contains(Names::said($d['sender'], $d['note']), $want)));
			} else {
				$text[] = $v;
				foreach (Alike::handles($v) as $h) {
					if ($set !== [] && !in_array([], $this->termsOfWord($h), true) && $this->termsOfWord($h) !== []) {
						$cut($this->wordSet($h, $set === null ? $u : array_intersect_key($u, $set)));
					}
				}
			}
		}
		if ($set === null || $set === []) {
			return [];   // nothing the index could narrow it down with: no pattern is that vague
		}
		$set = array_filter(array_intersect_key($u, $set), fn ($d) => !$d['image'] && empty($d['only']) && !isset($d['closed']) && ($p['clip'] || empty($d['clip'])));
		if ($text === []) {
			return array_map(fn () => true, $set);
		}
		$out = [];
		$where = array_filter($p['m'], fn ($m) => $m[0] === 'text' && ($m[2] ?? -1) >= 0) !== [];
		foreach (array_chunk(array_keys($set), 2000) as $some) {
			foreach ($this->norms($some) as $f => $norm) {
				foreach ($text as $v) {
					if (!Alike::has($norm, $v)) {
						continue 2;
					}
				}
				if ($where && !Alike::placed($p['m'], self::textOf($norm))) {
					continue;   // rule 10
				}
				$out[$f] = true;
			}
		}
		return $out;
	}

	/** Rule 2, for evaluate(): the lessons of all nodes on what their rules hold. */
	private function lessons(array $nodes, array $u, array $auto): array {
		foreach ($nodes as $id => $n) {
			foreach ($n['rules']['like'] ?? [] as $p) {
				$auto[$id] = ($auto[$id] ?? []) + $this->alikeSet($p, $u);
			}
			$own = $this->ownYears($nodes, $id);
			foreach ($own === [] ? [] : $this->saidYears($n, $u) as $f => $y) {
				if (isset($own[$y])) {
					$auto[$own[$y]][$f] = true;   // rule 11: the reader has a tab for that year
				}
			}
		}
		foreach ($nodes as $id => $n) {
			foreach ($n['rules']['unlike'] ?? [] as $p) {
				$out = $this->alikeSet($p, $u);
				if ($out !== []) {
					foreach ($this->subtree($nodes, $id) as $s) {
						$auto[$s] = array_diff_key($auto[$s] ?? [], $out);
					}
				}
			}
		}
		return $auto;
	}

	/** The reader's own tabs below a node that are called like a year. @return array<int,int> year => node */
	private function ownYears(array $nodes, int $id): array {
		$out = [];
		if (array_filter($nodes[$id]['rules']['like'] ?? [], fn ($p) => Alike::yearMark($p['m']) !== null) !== []) {
			foreach ($nodes as $n) {
				if ($n['parent'] === $id && preg_match('/^(?:19|20)\d\d$/', $n['name'])) {
					$out[(int)$n['name']] = $n['id'];
				}
			}
		}
		return $out;
	}

	/** Rule 11: the years read on the papers of this node's lessons. 0: none at that spot. @return array<int,int> file id => year */
	private function saidYears(array $node, array $u): array {
		$out = [];
		foreach ($node['rules']['like'] ?? [] as $p) {
			$m = Alike::yearMark($p['m']);
			if ($m !== null) {
				foreach (array_chunk(array_keys($this->alikeSet($p, $u)), 2000) as $some) {
					foreach ($this->norms($some) as $f => $norm) {
						$out[$f] = ($out[$f] ?? 0) ?: Alike::yearAt($m, self::textOf($norm));
					}
				}
			}
		}
		return $out;
	}

	/** What a pattern may hold, from the indexes alone: rather too many than too few (BinderBranches, rule 1). @return array<int,true> */
	private function alikeMay(string $uid, array $p): array {
		$set = null;
		$cut = function (array $have) use (&$set): void {
			$set = $set === null ? $have : array_intersect_key($set, $have);
		};
		foreach (Alike::must($p['m']) as [$k, $v]) {
			if ($k === 'text') {
				foreach (Alike::handles($v) as $h) {
					if ($set !== [] && !in_array([], $this->termsOfWord($h), true) && $this->termsOfWord($h) !== []) {
						$cut(self::unpackPart($this->packWord($h), 0, PHP_INT_MAX - 1));
					}
				}
			}
		}
		foreach (Alike::must($p['m']) as [$k, $v]) {
			if ($set === [] || $k === 'text') {
				continue;
			}
			if ($k === 'doc') {
				$cut([(int)$v => true]);
			} elseif ($k === 'find') {
				$cut(self::unpackPart($this->packWord($v), 0, PHP_INT_MAX - 1));
			} elseif ($k === 'type') {
				$cut($this->store->ofTypes([$v]));
			} elseif (($want = DocTypes::sameName($v)) !== '') {
				$cut($this->store->sentBy(fn (string $s) => str_contains(Names::said($s), $want), $uid));
			}
		}
		return $set ?? [];
	}

	/** All the user's entries a pattern holds for. @return array<int,array> file id => its facts (universe()) */
	private function alikeAll(string $uid, array $p): array {
		$ids = array_keys($this->alikeMay($uid, $p));
		sort($ids);
		$out = [];
		foreach (array_chunk($ids, 5000) as $some) {
			$u = $this->entries($uid, $some, false);
			$out += array_intersect_key($u, $this->alikeSet($p, $u));
		}
		return $out;
	}

	// ------------------------------------------------------------------ the first guess

	/**
	 * What makes this paper one of its kind, seen from the place it was put to: the names on the way there that stand on it (the reader's own
	 * words are the best sign), the sender, the document type when no name says what it is – and, without a sender, its title.
	 * @return list<array{0:string,1:string}>
	 */
	private function guessMarks(string $uid, int $id, array $d, array $way): array {
		$norm = $this->norms([$id])[$id] ?? '';
		$marks = [];
		if (trim($d['sender']) !== '') {
			$marks[] = ['sender', trim($d['sender'])];
		} elseif ($d['note'] !== '' && preg_match('/([\w.%+-]+@[\w.-]+\.[a-z]{2,})/iu', $d['note'], $m)) {
			$marks[] = ['sender', $m[1]];
		}
		$said = false;   // a name on the way says what kind of paper it is or whose
		foreach (array_reverse($way) as $i => $name) {
			$k = DocTypes::sameName($name);
			if (trim(Alike::norm($name)) === '' || ($marks !== [] && $marks[0][0] === 'sender' && $k !== '' && str_contains(DocTypes::sameName($marks[0][1]), $k))) {
				continue;
			}
			if (Alike::has($norm, $name)) {
				$marks[] = ['text', $name];
				$said = $said || $i === 0;
			}
		}
		if (!$said && $d['doctype'] !== '') {
			$marks[] = ['type', $d['doctype']];
		}
		if (count($marks) < 2) {
			[$top] = $this->raws([$id])[$id] ?? [''];
			foreach (array_reverse(explode("\n", $top)) as $t) {   // the subject, the title, the name
				$g = Alike::gist($t);
				if ($g !== '' && Alike::has($norm, $g)) {
					$marks[] = ['text', $g];
					break;
				}
			}
		}
		if (!self::tells($marks)) {
			// neither sender nor title (reports, forms): the lines on top that stand on other papers as well, the rarest first
			$cand = [];
			foreach (Alike::lines($this->raws([$id])[$id][1] ?? '', 15) as $l) {
				$g = mb_strlen($l, 'UTF-8') <= 80 ? Alike::gist($l) : '';
				if ($g === '' || mb_strlen($g, 'UTF-8') < 8 || isset($cand[$g]) || count($cand) >= 8) {
					continue;
				}
				$others = count($this->alikeAll($uid, ['m' => [['text', $g]], 'clip' => !empty($d['clip'])]));
				if ($others >= 2 && $others <= 2000) {
					$cand[$g] = $others;
				}
			}
			asort($cand);
			foreach (array_slice(array_keys($cand), 0, 2) as $g) {
				$marks[] = ['text', $g];
			}
		}
		return Alike::cleanMarks($marks);
	}

	/**
	 * Marked was only a year, or one thing that says too little (1.3.6.8, Jo: a certificate stood in the tab of the wrong year, he wanted to show Fundus
	 * where the right one is – nothing else): the rest is found here. With a year: the words beside it and the sender – never sender and kind alone,
	 * which would fetch every letter of that sender. Nothing to go by: the lesson is for this one paper.
	 */
	private function complete(string $uid, int $id, array $d, array $marks, array $way): array {
		if ($marks === [] || self::tells($marks)) {
			return $marks;
		}
		$y = Alike::yearMark($marks);
		if ($y === null) {
			return Alike::cleanMarks(array_merge($marks, $this->guessMarks($uid, $id, $d, $way)));
		}
		[, $text] = $this->raws([$id])[$id] ?? ['', ''];
		$line = Alike::yearLine($text, (int)$y[1], (int)($y[2] ?? 0));
		$more = [];
		if ($line !== '') {
			$more[] = ['text', $line];
			if (trim($d['sender']) !== '') {
				$more[] = ['sender', trim($d['sender'])];
			}
		}
		$all = Alike::cleanMarks(array_merge(Alike::must($marks), $more, [$y]));
		if ($line !== '' && !self::tells($all)) {   // no sender: other words the papers share, never the kind alone
			$all = Alike::cleanMarks(array_merge(Alike::must($all), array_filter($this->guessMarks($uid, $id, $d, $way), fn ($m) => $m[0] === 'text'), [$y]));
		}
		return self::tells($all) ? $all : [['doc', (string)$id], $y];
	}

	/** Is this enough to go by? One word or a bare type would sweep up half the stock. */
	private static function tells(array $marks): bool {
		$marks = Alike::must($marks);
		if (count($marks) >= 2 || in_array($marks[0][0] ?? '', ['doc', 'find'], true)) {
			return true;
		}
		return count($marks) === 1 && $marks[0][0] === 'text' && (count(Alike::handles($marks[0][1])) >= 2 || preg_match('/\d/', $marks[0][1]) === 1);
	}

	// ------------------------------------------------------------------ filing

	/**
	 * One paper filed, its fellows with it (rules 3 to 9). $opt: marks (the marker's, else guessed), out, in (papers judged), made (nodes made
	 * for this step, they go when it is taken back), plus (marked before, beside the guess). Whoever corrects gives token: that step is taken back first (rule 8).
	 */
	public function fileAlike(string $uid, int $id, int $node, array $opt = []): array {
		if (($opt['token'] ?? '') !== '') {
			$this->undoAlike($uid, (string)$opt['token'], false);
		}
		return OneCommit::run($this->db, fn () => $this->fileAlikeInOne($uid, $id, $node, $opt));
	}

	private function fileAlikeInOne(string $uid, int $id, int $node, array $opt): array {
		$tab = $node;
		$node = $this->homeOf($uid, $node);
		$by = $tab !== $node;
		$path = $this->seen($uid, $id);
		$this->notPrivate($uid, $path, $id);
		$this->own($uid, $node);
		$nodes = $this->nodes($uid);
		$text = self::textOf($this->norms([$id])[$id] ?? '  ');
		$given = Alike::cleanMarks($opt['marks'] ?? null);
		$plus = Alike::cleanMarks($opt['plus'] ?? null);
		// rule 11: into a tab called like a year that stands on the paper – the lesson is the binder's above
		if (preg_match('/^(?:19|20)\d\d$/', $nodes[$node]['name']) && $nodes[$node]['parent'] > 0 && in_array((int)$nodes[$node]['name'], Alike::years($text), true)
			&& (Alike::yearMark($given) !== null || ($given === [] && empty($opt['whole'])))) {
			if ($given === [] && Alike::yearMark($plus) === null) {
				$plus[] = ['year', $nodes[$node]['name']];
			}
			$node = $nodes[$node]['parent'];
		}
		$way = $this->wayUp($nodes, $node) + array_fill_keys($this->firmBelow($nodes, $node), true);   // (BinderTwins, rule b)
		$u = $this->universe($uid, [$id], [$id => $path]);
		$d = $u[$id] ?? null;
		$was = array_column($this->placesOf($uid, [$id], [$id => $path])[$id] ?? [], 'id');
		$was = array_values(array_unique(array_filter(array_map(fn ($x) => $this->homeOf($uid, $x), $was), fn ($x) => $x > 0)));
		$from = array_values(array_filter($was, fn ($x) => !isset($way[$x]) && !in_array($node, $this->subtree($nodes, $x), true)));
		$undo = ['token' => bin2hex(random_bytes(8)), 'rules' => [], 'marks' => [], 'files' => [], 'made' => array_values(array_map('intval', $opt['made'] ?? []))];
		$out = array_flip(array_map('intval', $opt['out'] ?? []));
		$in = array_values(array_diff(array_map('intval', $opt['in'] ?? []), [$id]));

		if ($d !== null && !$d['image']) {
			$given = $this->complete($uid, $id, $d, $given, $nodes[$node]['path']);
			if ($given === [] && $plus !== [] && Alike::must($plus) === []) {
				$given = $this->complete($uid, $id, $d, $plus, $nodes[$node]['path']);   // a year marked in the document, nothing else
			}
		}
		$marks = $d === null || $d['image'] ? [] : ($given !== [] ? $given : $this->guessMarks($uid, $id, $d, $nodes[$node]['path']));
		$marks = $d === null || $d['image'] ? [] : Alike::setPlaces(Alike::cleanMarks(array_merge(Alike::cleanMarks($opt['also'] ?? null), $plus, $marks)), $text);   // plus: marked in the document before it was filed; also: rule 12
		$pattern = ['m' => $marks, 'clip' => !empty($d['clip'])];

		// rule 6: it lies under a lesson of another binder
		$other = null;
		if ($d !== null && $given === [] && Alike::must($plus) === [] && empty($opt['whole'])) {
			foreach ($nodes as $o => $n) {
				if (isset($way[$o]) || in_array($o, $this->subtree($nodes, $node), true)) {
					continue;
				}
				foreach ($n['rules']['like'] as $p) {
					if (isset($this->alikeSet($p, $u)[$id])) {
						$other = ['node' => $o, 'p' => $p];
						break 2;
					}
				}
			}
		}

		$hits = [];
		$stay = [];
		$vague = false;
		if ($other === null && $marks !== [] && self::tells($marks)) {
			foreach ($in as $f) {   // rule 7: marks the paper that belongs here too does not have
				$fu = $this->universe($uid, [$f]);
				$less = array_values(array_filter($marks, fn ($m) => $m[0] === 'year' || isset($this->alikeSet(['m' => [$m], 'clip' => true], $fu)[$f])
					|| ($m[0] === 'text' && Alike::has($this->norms([$f])[$f] ?? '', $m[1]))));
				if (self::tells($less)) {
					$marks = $less;
					if (!Alike::placed($marks, self::textOf($this->norms([$f])[$f] ?? '  '))) {
						$marks = array_map(fn ($m) => $m[0] === 'text' ? [$m[0], $m[1], -1] : $m, $marks);   // rule 10
					}
				}
			}
			$pattern['m'] = $marks;
			$all = $this->alikeAll($uid, $pattern);
			[$hits, $stay] = $this->fellows($uid, $all, $id, $node, $nodes, $way, $from);
			$bad = array_intersect_key($all, $out);
			if ($bad !== []) {
				$more = $this->separator($uid, $id, $marks, array_keys($bad), array_keys(array_diff_key($hits, $out)), $nodes[$node]['path']);
				if ($more !== null) {
					$pattern['m'] = $marks = Alike::setPlaces(Alike::cleanMarks(array_merge($marks, [$more])), $text);
					$all = $this->alikeAll($uid, $pattern);
					[$hits, $stay] = $this->fellows($uid, $all, $id, $node, $nodes, $way, $from);
				}
			}
		} else {
			$vague = $other === null;
		}

		// what is changed, as it was
		$files = array_values(array_unique(array_merge([$id], $in, array_keys($hits), array_keys($stay), array_keys($out))));
		$undo['files'] = $files;
		foreach ($this->handOf($uid, $files, true) as $f => $ms) {
			$undo['marks'][$f] = $ms;
		}
		$rules = [];
		if ($by) {   // into a tab that made itself, or a firm one: the paper gets its names
			$undo['slots'] = $this->slotStore($uid);
			$this->byTab($uid, array_merge([$id], $in), $tab);
		}
		if (is_array($opt['levels'] ?? null)) {   // the order inside, tapped in the panel (BinderOrder)
			$was = $this->slotStore($uid);
			[$levels, $slots] = $this->resolve($uid, $id, $opt['levels'], $was);
			$slots = $this->pinned($uid, $id, $opt['levels'], $levels, $slots);
			if ($slots !== $was) {
				$undo['slots'] ??= $was;
				$this->keepSlots($uid, $slots);
			}
			if ($levels !== $nodes[$node]['rules']['auto']) {
				$rules[$node] = ['auto' => $levels] + $nodes[$node]['rules'];
			}
		}
		$ruleOf = function (int $n) use (&$rules, $nodes): array {
			return $rules[$n] ?? $nodes[$n]['rules'];
		};

		// the paper itself (and those said to belong here): by hand, out of where it was
		$this->placeManyInOne($uid, array_merge([$id], $in), $node, true);
		if ($hits !== [] || ($other === null && !$vague)) {
			$r = $ruleOf($node);
			$r['like'][] = $pattern;
			$rules[$node] = $r;
			// filed back: what once took them away from here or a binder above goes (rule 5)
			foreach (array_keys($way) as $n) {
				$r = $ruleOf($n);
				$keep = array_values(array_filter($r['unlike'], fn ($p) => $d === null || !isset($this->alikeSet($p, $u)[$id])));
				if (count($keep) !== count($r['unlike'])) {
					$rules[$n] = ['unlike' => $keep] + $r;
				}
			}
			$this->leave($uid, $hits, $nodes, $way, $pattern, $rules, $ruleOf);
			if ($hits !== []) {
				$this->clearMarks($uid, array_keys($way), array_keys($hits), -1);   // taken out of here or of a binder above once: in again
			}
			// rule 4: what has its place elsewhere, and what was judged as not belonging here
			$this->clearMarks($uid, [$node], array_keys($stay + array_intersect_key($all ?? [], $out)), -2);
			OneCommit::rows($this->db, 'fundus_binder_doc', ['binder_id', 'file_id', 'uid', 'mode'],
				array_map(fn ($f) => [$node, $f, $uid, -1], array_keys($stay + array_intersect_key($all ?? [], $out))));
		}
		foreach ($rules as $n => $r) {   // commits: the few binders on both ways, inside the one commit
			$undo['rules'][$n] = $this->rulesNow($uid, $n) ?? $nodes[$n]['rules'];
			$this->set($uid, $n, null, $r, $nodes[$n]['rules']);
		}
		unset($this->setsOf[$uid]);
		// rule 13: it lies where the reader put it and nowhere else
		$now = $this->nodes($uid);
		$own = $this->ownYears($now, $node);
		foreach ($this->placesOf($uid, array_merge([$id], $in)) as $f => $list) {
			foreach ($list as $pl) {
				$at = $this->homeOf($uid, $pl['id']);
				if ($at !== $node && isset($now[$at]) && !in_array($at, $own, true) && !(isset($this->twinOf[$at][$f]) && $now[$at]['parent'] === $node)) {   // (BinderTwins, rule 4)
					$this->clearMarks($uid, [$at], [$f]);
					$this->mark($uid, $f, $at, -1);
				}
			}
		}
		$this->touchRecent($uid, $node);
		$this->keepUndo($uid, $undo);
		$hits = array_diff_key($hits, $out);
		$years = Alike::yearMark($marks) !== null && !$vague && $other === null ? $this->yearsOf($marks, array_merge([$id], array_keys($hits))) : null;
		$res = ['token' => $undo['token'], 'id' => $id, 'node' => $node, 'tab' => $by ? $tab : null, 'path' => implode(' › ', $nodes[$node]['path']), 'marks' => $this->said($marks), 'vague' => $vague,
			'n' => count($hits), 'docs' => $this->rowsFor(array_slice(array_keys($hits), 0, 300), $years ?? []), 'years' => $years === null ? null : self::perYear($years), 'year' => ($years[$id] ?? 0) ?: null, 'else' => count(array_diff_key($stay, $out)),
			'near' => $other === null && !$vague ? $this->near($uid, $id, $node, $marks, $pattern['clip'], $nodes, $way, $from, $hits + $stay + $out + array_flip($in)) : []];
		if ($other !== null) {
			$res['differ'] = $this->differFor($uid, $id, $node, $other, $nodes);
		}
		return $res;
	}

	/** @return array<int,true> a node and those above it */
	private function wayUp(array $nodes, int $node): array {
		$way = [];
		for ($n = $nodes[$node] ?? null, $g = 0; $n !== null && $g <= self::MAX_DEPTH; $n = $nodes[$n['parent']] ?? null, $g++) {
			$way[$n['id']] = true;
		}
		return $way;
	}

	/**
	 * Which of these go along (rule 4): those lying where the paper lay – in one of $from, or without a place when it had none.
	 * @return array{0:array<int,array>,1:array<int,array>} going along, staying elsewhere
	 */
	private function fellows(string $uid, array $all, int $id, int $node, array $nodes, array $way, array $from): array {
		unset($all[$id]);
		$go = [];
		$stay = [];
		$near = [];
		foreach ($from as $x) {
			$near += array_flip($this->subtree($nodes, $x));
		}
		$here = array_flip($this->subtree($nodes, $node));
		foreach (array_chunk(array_keys($all), 1000) as $some) {
			$places = $this->placesOf($uid, $some, array_map(fn ($d) => $d['path'], array_intersect_key($all, array_flip($some))));
			$hand = $this->handOf($uid, $some, true);   // -2 is no judgement (BinderBack, rule 4)
			foreach ($some as $f) {
				$at = array_values(array_filter(array_column($places[$f] ?? [], 'id'), fn ($x) => !isset($way[$x])));
				if (($hand[$f][$node] ?? 0) === -1) {
					$stay[$f] = $all[$f];   // taken out of here once by hand
				} elseif ($at === [] || array_filter($at, fn ($x) => isset($near[$this->homeOf($uid, $x)]))) {
					$go[$f] = $all[$f];
				} elseif (array_filter($at, fn ($x) => isset($here[$this->homeOf($uid, $x)]))) {
					continue;   // in a tab below: fine as it is
				} else {
					$stay[$f] = $all[$f];
				}
			}
		}
		return [$go, $stay];
	}

	/** Rule 5: out of the binders they lay in – marks by hand go, and where rules or lessons held them the pattern is kept away. */
	private function leave(string $uid, array $hits, array $nodes, array $way, array $pattern, array &$rules, callable $ruleOf): void {
		$tops = [];
		foreach (array_chunk(array_keys($hits), 1000) as $some) {
			$u = array_intersect_key($hits, array_flip($some));
			$auto = $this->evaluate($nodes, $u, []);
			$gone = [];
			foreach ($this->handOf($uid, $some) as $f => $ms) {
				foreach ($ms as $n => $mode) {
					if ($mode > 0 && !isset($way[$n])) {
						$gone[$n][] = $f;
					}
				}
			}
			foreach ($gone as $n => $fs) {   // commits: one statement per binder, inside the one commit
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_binder_doc')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))
					->andWhere($qb->expr()->eq('binder_id', $qb->createNamedParameter($n, IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($fs, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
			}
			foreach ($auto as $n => $set) {
				if ($set === [] || isset($way[$n])) {
					continue;
				}
				// the highest binder that is not on the way to the new place
				$at = $n;
				for ($m = $nodes[$n] ?? null, $g = 0; $m !== null && !isset($way[$m['id']]) && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
					$at = $m['id'];
				}
				$tops[$at] = true;
			}
		}
		foreach (array_keys($tops) as $n) {
			// a lesson with just these marks is moved, not forbidden
			foreach ($this->subtree($nodes, $n) as $s) {
				$r = $ruleOf($s);
				$keep = array_values(array_filter($r['like'], fn ($p) => Alike::key($p['m']) !== Alike::key($pattern['m'])));
				if (count($keep) !== count($r['like'])) {
					$rules[$s] = ['like' => $keep] + $r;
				}
			}
			$r = $ruleOf($n);
			$r['unlike'][] = $pattern;
			$rules[$n] = $r;
		}
	}

	/** Rule 7: a mark the paper and its fellows have and none of $bad. null: none that would keep four of five. */
	private function separator(string $uid, int $id, array $marks, array $bad, array $good, array $names): ?array {
		[$top, $text] = $this->raws([$id])[$id] ?? ['', ''];
		$cand = [];
		foreach (Alike::anchors($text) as $x) {
			$cand[] = [$x['value'], $x['score']];
		}
		foreach (Alike::lines($text, 25) as $l) {
			$g = Alike::gist($l);
			if ($g !== '' && mb_strlen($l, 'UTF-8') <= 60) {
				$cand[] = [$g, 1];
			}
		}
		foreach ($names as $n) {
			$cand[] = [$n, 7];
		}
		$own = Alike::norm($top) . Alike::norm($text);
		$badN = $this->norms($bad);
		$goodN = $this->norms(array_slice($good, 0, 1000));
		$best = null;
		foreach ($cand as [$v, $score]) {
			if (!Alike::has($own, $v) || in_array(Alike::norm($v), array_map(fn ($m) => Alike::norm($m[1]), Alike::must($marks)), true)
				|| array_filter($badN, fn ($t) => Alike::has($t, $v))) {
				continue;
			}
			$kept = $goodN === [] ? 1.0 : count(array_filter($goodN, fn ($t) => Alike::has($t, $v))) / count($goodN);
			if ($kept >= 0.8 && ($best === null || [$kept, $score] > $best[0])) {
				$best = [[$kept, $score], ['text', $v]];
			}
		}
		return $best === null ? null : $best[1];
	}

	/** Papers from the same place that miss just one mark: shown as "perhaps these, too". */
	private function near(string $uid, int $id, int $node, array $marks, bool $clip, array $nodes, array $way, array $from, array $known): array {
		$marks = Alike::must($marks);
		if (($marks[0][0] ?? '') === 'doc') {
			return [];
		}
		$loose = array_map(fn ($m) => $m[0] === 'text' ? [$m[0], $m[1], -1] : $m, $marks);
		$out = [];
		if ($loose !== $marks) {   // all the words, but at other places (rule 10)
			$all = array_diff_key($this->alikeAll($uid, ['m' => $loose, 'clip' => $clip]), $known);
			if (count($all) <= 400) {
				[$out] = $this->fellows($uid, $all, $id, $node, $nodes, $way, $from);
			}
		}
		foreach (count($marks) < 2 ? [] : $marks as $i => $m) {
			$less = $marks;
			unset($less[$i]);
			$less = array_values($less);
			if (!self::tells($less) && !($less[0][0] === 'sender')) {
				continue;
			}
			$all = array_diff_key($this->alikeAll($uid, ['m' => $less, 'clip' => $clip]), $known);
			if ($all === [] || count($all) > 400) {
				continue;   // hundreds are no "perhaps"
			}
			[$go] = $this->fellows($uid, $all, $id, $node, $nodes, $way, $from);
			$out += $go;
			if (count($out) >= 8) {
				break;
			}
		}
		return $this->rowsFor(array_slice(array_keys($out), 0, 8));
	}

	/** @return array<int,int> file id => the year on it at the spot marked, 0: none */
	private function yearsOf(array $marks, array $ids): array {
		$m = Alike::yearMark($marks);
		$out = [];
		foreach (array_chunk($m === null ? [] : $ids, 2000) as $some) {
			foreach ($this->norms($some) as $f => $norm) {
				$out[$f] = Alike::yearAt($m, self::textOf($norm));
			}
		}
		return $out;
	}

	/** How many papers of each year, the newest first; 0: without. @return list<array{0:int,1:int}> */
	private static function perYear(array $years): array {
		$n = array_count_values($years);
		krsort($n);
		return array_map(fn ($y) => [$y, $n[$y]], array_keys($n));
	}

	/** Papers as the lists show them. @return list<array{id:int,name:string,sub:string}> */
	private function rowsFor(array $ids, array $years = []): array {
		$docs = $this->store->docs($ids);
		$cls = $this->store->classesOf($ids);
		$types = array_column($this->types(), 'name', 'id');
		$out = [];
		foreach ($ids as $f) {
			$d = $docs[$f] ?? null;
			if ($d === null) {
				continue;
			}
			$out[] = ['id' => (int)$f, 'name' => (string)($d['title'] ?? '') !== '' ? (string)$d['title'] : (string)$d['name'], 'file' => (string)$d['name'], 'mtime' => (int)$d['mtime'],
				'sub' => implode(' · ', array_filter([(string)(($years[$f] ?? 0) ?: ''), $types[$cls[$f][0] ?? ''] ?? '', (string)($cls[$f][1] ?? '')], fn ($x) => (string)$x !== '')), 'noyear' => ($years[$f] ?? 1) === 0];
		}
		return $out;
	}

	/** Marks with the words to show for them. */
	private function said(array $marks): array {
		$types = array_column($this->types(), 'name', 'id');
		return array_map(fn ($m) => ['k' => $m[0], 'v' => $m[1], 'at' => $m[2] ?? -1, 'label' => $m[0] === 'type' ? (string)($types[$m[1]] ?? $m[1]) : $m[1]], array_values(array_filter($marks, fn ($m) => $m[0] !== 'doc')));
	}

	// ------------------------------------------------------------------ what tells the two apart (rule 6)

	private function differFor(string $uid, int $id, int $node, array $other, array $nodes): array {
		$all = $this->alikeAll($uid, $other['p']);
		unset($all[$id]);
		$at = [];
		foreach (array_chunk(array_keys($all), 1000) as $some) {
			foreach ($this->placesOf($uid, $some) as $f => $list) {
				if (in_array($other['node'], array_map(fn ($x) => $this->homeOf($uid, $x), array_column($list, 'id')), true)) {
					$at[] = $f;
				}
			}
			if (count($at) >= 30) {
				break;
			}
		}
		// the one put there by hand taught the lesson: that one is shown
		$hand = array_filter($this->handOf($uid, $at), fn ($m) => ($m[$other['node']] ?? 0) > 0);
		$sample = $hand !== [] ? (int)array_key_first($hand) : ($at[0] ?? 0);
		$res = ['node' => $other['node'], 'path' => implode(' › ', $nodes[$other['node']]['path']), 'n' => count($at), 'spots' => [], 'other' => null];
		if ($sample === 0) {
			return $res;
		}
		$raw = $this->raws([$id, $sample]);
		$more = array_values($this->norms(array_slice(array_diff($at, [$sample]), 0, 12)));
		$join = fn (int $f) => ($raw[$f][0] ?? '') . "\n" . ($raw[$f][1] ?? '');
		$res['spots'] = Alike::differences($join($id), $join($sample), array_merge($nodes[$node]['path'], $nodes[$other['node']]['path']), $more);
		$res['other'] = $this->rowsFor([$sample])[0] ?? null;
		$res['mine'] = $this->rowsFor([$id])[0] ?? null;
		return $res;
	}

	/**
	 * The answer: $a tells the paper filed, $b the other ("" when only one of them has something there). Both lessons get their mark, and the
	 * papers of the other binder that have $a move over. $whole: all of them belong to the new place – the lesson moves.
	 */
	public function differ(string $uid, int $id, int $node, int $other, string $a, string $b, bool $whole, string $token, array $made = [], ?array $levels = null): array {
		$this->undoAlike($uid, $token, false);
		if ($whole) {
			return $this->fileAlike($uid, $id, $node, ['whole' => true, 'made' => $made, 'levels' => $levels, 'marks' => $this->lessonFor($uid, $id, $other)]);
		}
		return OneCommit::run($this->db, function () use ($uid, $id, $node, $other, $a, $b, $made, $levels): array {
			$base = $this->lessonFor($uid, $id, $other);
			if ($base === [] || (trim($a) === '' && trim($b) === '')) {
				throw new \InvalidArgumentException('differ');
			}
			$before = $this->nodes($uid)[$other]['rules'];
			$new = $before;
			if (trim($b) !== '') {
				foreach ($new['like'] as $i => $p) {
					if (Alike::key($p['m']) === Alike::key($base)) {
						$new['like'][$i]['m'] = Alike::cleanMarks(array_merge($base, [['text', $b, -1]]));
					}
				}
				$this->set($uid, $other, null, $new);
			}
			// without a sign of its own the paper goes alone
			$r = trim($a) !== '' ? $this->fileAlikeInOne($uid, $id, $node, ['whole' => true, 'made' => $made, 'levels' => $levels, 'marks' => array_merge($base, [['text', $a]])])
				: $this->fileAlikeInOne($uid, $id, $node, ['made' => $made, 'levels' => $levels]);
			$u = $this->undoKept($uid);
			if ($u !== null) {
				$u['rules'][$other] = $before;
				$this->keepUndo($uid, $u);
			}
			unset($r['differ']);
			return $r;
		});
	}

	/** The marks of the lesson at $other that holds for this paper. */
	private function lessonFor(string $uid, int $id, int $other): array {
		$u = $this->universe($uid, [$id], [$id => $this->seen($uid, $id)]);
		foreach ($this->own($uid, $other)['rules']['like'] as $p) {
			if (isset($this->alikeSet($p, $u)[$id])) {
				return $p['m'];
			}
		}
		return [];
	}

	// ------------------------------------------------------------------ the marker

	/** The beginning of a paper as Fundus reads it, line by line, for the marker. */
	public function readFor(string $uid, int $id): array {
		$this->notPrivate($uid, $this->seen($uid, $id), $id);
		[, $text] = $this->raws([$id])[$id] ?? ['', ''];
		return ['lines' => Alike::lines($text), 'doc' => $this->rowsFor([$id])[0] ?? null, 'broken' => TextSound::marked((string)($this->store->heads([$id], 4, false)[$id] ?? ''))];
	}

	/** A search with AND, OR or brackets, when it holds for this paper: then the whole of it is what the others must have (BinderJoined). '' else. */
	public function joinedFor(string $uid, int $id, string $q): string {
		$path = $this->seen($uid, $id);
		$this->notPrivate($uid, $path, $id);
		$w = self::isJoined($q) ? self::joinedOf($q) : '';
		return $w !== '' && mb_strlen($w, 'UTF-8') <= 500 && self::isJoined($w) && isset($this->wordSet($w, $this->universe($uid, [$id], [$id => $path]))[$id]) ? $w : '';
	}

	/** Which of the words searched for stand on this paper, as they are written there ("steuerbesch" → "Steuerbescheinigung"), four at most. @return list<string> */
	public function wordsOn(string $uid, int $id, array $words): array {
		$this->notPrivate($uid, $this->seen($uid, $id), $id);
		$raw = implode("\n", $this->raws([$id])[$id] ?? []);
		$norm = $this->norms([$id])[$id] ?? '';
		$out = [];
		foreach (array_slice($words, 0, 12) as $w) {
			$w = is_scalar($w) ? trim((string)$w) : '';
			if (mb_strlen($w, 'UTF-8') < 3 || !preg_match('/(?<![\p{L}\p{N}])' . str_replace('\ ', '\s+', preg_quote($w, '/')) . '[\p{L}\p{N}]*/iu', $raw, $m)) {
				continue;
			}
			$v = trim((string)preg_replace('/\s+/u', ' ', $m[0]));
			if (Alike::has($norm, $v)) {
				$out[Alike::norm($v)] ??= $v;
			}
		}
		return array_slice(array_values($out), 0, 4);
	}

	/** How many papers these marks hold for, and whether this one is among them – while marking, nothing is changed. */
	public function countAlike(string $uid, int $id, array $marks, array $also = []): array {
		$path = $this->seen($uid, $id);
		$this->notPrivate($uid, $path, $id);
		$marks = Alike::setPlaces(Alike::cleanMarks($marks), self::textOf($this->norms([$id])[$id] ?? '  '));
		$also = Alike::cleanMarks($also);
		if ($marks === [] && $also === []) {
			return ['n' => 0, 'has' => false, 'enough' => false];
		}
		$d = $this->universe($uid, [$id], [$id => $path])[$id] ?? null;
		if ($d !== null && $marks !== [] && Alike::must($marks) === []) {   // a year alone: as fileAlike() will do it
			$marks = Alike::setPlaces($this->complete($uid, $id, $d, $marks, []), self::textOf($this->norms([$id])[$id] ?? '  '));
		}
		$marks = Alike::cleanMarks(array_merge($also, $marks));
		$p = ['m' => $marks, 'clip' => true];
		$own = isset($this->alikeSet($p, $this->universe($uid, [$id], [$id => $path]))[$id]);
		$enough = self::tells($marks);
		$all = $enough ? array_keys(array_diff_key($this->alikeAll($uid, $p), [$id => 1])) : [];
		return ['n' => count($all), 'has' => $own, 'enough' => $enough]
			+ (Alike::yearMark($marks) !== null ? ['years' => self::perYear($this->yearsOf($marks, array_merge([$id], array_slice($all, 0, 5000))))] : []);
	}

	// ------------------------------------------------------------------ taken back (rule 8)

	/*
	 * ONLY WHAT THE STEP DID (1.3.6.47, Jo: a tab with its rule had vanished). Between a filing and its "Undo" the reader may have changed the settings: given
	 * the new tab a rule, entered names or aliases. Until then "Undo" put the binders' rules and all names back as they had been before the filing – and with
	 * them went everything entered since; a tab made for the filing went, rule and all. Now keepUndo() keeps what the step changed, and undoAlike() changes just
	 * that back, where it still stands as the step left it. A tab made for it goes only if nobody has done anything with it since.
	 * Test: tests/server/binder_undo.php
	 */

	/** What one step changed, piece by piece: [way, was there, before, is there, after]. Lists count as one piece. @return list<array> */
	private static function changes(mixed $was, mixed $is, array $way = []): array {
		$map = fn ($x) => is_array($x) && ($x === [] || !array_is_list($x));
		if (!$map($was) || !$map($is)) {
			return $was === $is ? [] : [[$way, true, $was, true, $is]];
		}
		$out = [];
		foreach ($was + $is as $k => $_) {
			if (!array_key_exists($k, $was) || !array_key_exists($k, $is)) {
				$out[] = [[...$way, $k], array_key_exists($k, $was), $was[$k] ?? null, array_key_exists($k, $is), $is[$k] ?? null];
			} else {
				$out = array_merge($out, self::changes($was[$k], $is[$k], [...$way, $k]));
			}
		}
		return $out;
	}

	/** changes() taken back in $now, except where something else stands there by now. */
	private static function changedBack(array $now, array $changes): array {
		foreach ($changes as [$way, $had, $was, $has, $is]) {
			if ($way === []) {
				$now = $now == $is && is_array($was) ? $was : $now;
				continue;
			}
			$last = array_pop($way);
			$at = &$now;
			foreach ($way as $k) {
				if (!is_array($at[$k] ?? null)) {
					unset($at);
					continue 2;
				}
				$at = &$at[$k];
			}
			if (array_key_exists($last, $at) === $has && (!$has || $at[$last] == $is)) {
				if ($had) {
					$at[$last] = $was;
				} else {
					unset($at[$last]);
				}
			}
			unset($at);
		}
		return $now;
	}

	/** What a tab says besides its place: name and rules; for "nobody has done anything with it since". */
	private static function saysOf(array $n): string {
		return md5((string)json_encode([$n['name'], $n['rules']]));
	}

	private function keepUndo(string $uid, ?array $u): void {
		if ($u !== null) {
			$nodes = $this->nodes($uid);
			$u['did'] = [];
			foreach ($u['rules'] as $n => $r) {
				$u['did'][$n] = isset($nodes[$n]) ? self::changes($r, $nodes[$n]['rules']) : [];
			}
			// (corrected after the filing: what the reader had given it by then counts, too)
			$bare = fn ($r) => self::cleanRules(array_intersect_key($r, ['auto' => 1, 'of' => 1, 'like' => 1, 'unlike' => 1])) == $r;
			$u['made'] = array_values(array_filter($u['made'], fn ($n) => isset($nodes[$n]) && $bare($nodes[$n]['rules'])));
			$u['says'] = array_map(fn ($n) => self::saysOf($n), array_intersect_key($nodes, array_flip($u['made'])));
			if (isset($u['slots'])) {
				$u['slotsDid'] = self::changes($u['slots'], $this->slotStore($uid));
			}
			unset($u['slots'], $u['rules']);
		}
		$c = $this->config();
		if ($c) {
			$u === null ? $c->deleteUserValue($uid, 'fundus', 'filing_undo') : $c->setUserValue($uid, 'fundus', 'filing_undo', base64_encode((string)gzdeflate((string)json_encode($u))));   // packed: a binder with thousands of papers
		} else {
			$this->recentMem['undo:' . $uid] = $u ?? [];
		}
	}

	private function undoKept(string $uid): ?array {
		$c = $this->config();
		$u = $c ? json_decode((string)@gzinflate((string)base64_decode($c->getUserValue($uid, 'fundus', 'filing_undo', ''))), true) : ($this->recentMem['undo:' . $uid] ?? null);
		return is_array($u) && isset($u['token']) ? $u : null;
	}

	/** The last step back: rules and marks by hand as they were; $all: the nodes made for it too, when nothing lies in them. */
	public function undoAlike(string $uid, string $token, bool $all = true): array {
		$u = $this->undoKept($uid);
		if ($u === null || $u['token'] !== $token) {
			throw new \InvalidArgumentException($this->l->t('This can no longer be undone – something else was filed since.'));
		}
		OneCommit::run($this->db, function () use ($uid, $u, $all): void {
			$this->nodesBack($uid, $u['nodes'] ?? []);
			$nodes = $this->nodes($uid);
			foreach (array_chunk($u['files'], 500) as $some) {
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_binder_doc')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))
					->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
			}
			$nodes = $this->nodes($uid);
			$whole = array_filter($u['made'], fn ($n) => isset($nodes[$n]) && ($u['says'][$n] ?? '') === self::saysOf($nodes[$n]));
			if (is_array($u['slots'] ?? null)) {   // a step from before 1.3.6.47
				$this->keepSlots($uid, $u['slots']);
			} elseif (($u['slotsDid'] ?? []) !== []) {
				$this->keepSlots($uid, self::changedBack($this->slotStore($uid), $u['slotsDid']));
			}
			$rows = [];
			foreach ($u['marks'] as $f => $ms) {
				foreach ($ms as $n => $mode) {
					if (isset($nodes[(int)$n]) || (int)$n === self::inboxId($uid)) {
						$rows[] = [(int)$n, (int)$f, $uid, (int)$mode];
					}
				}
			}
			OneCommit::rows($this->db, 'fundus_binder_doc', ['binder_id', 'file_id', 'uid', 'mode'], $rows);
			foreach ($u['did'] ?? [] as $n => $did) {   // commits: the few binders of the step, inside the one commit
				if (isset($nodes[(int)$n]) && $did !== []) {
					$this->set($uid, (int)$n, null, self::changedBack($nodes[(int)$n]['rules'], $did));
				}
			}
			foreach ($u['rules'] ?? [] as $n => $r) {   // a step from before 1.3.6.47; commits: the few binders of the step, inside the one commit
				if (isset($nodes[(int)$n])) {
					$this->set($uid, (int)$n, null, $r);
				}
			}
			if ($all) {
				foreach (array_reverse($u['made']) as $n) {   // commits: tabs made a moment ago, inside the one commit
					$now = $this->nodes($uid);
					$sub = isset($now[$n]) ? $this->subtree($now, $n) : [];
					if (array_diff($sub, $whole) !== []) {
						continue;   // it has a rule or another name by now, or a tab of its own: it stays
					}
					$used = array_filter($this->handOf($uid), fn ($ms) => array_intersect_key($ms, array_flip($sub)) !== []);
					if ($sub !== [] && $used === [] && !array_filter($sub, fn ($s) => $now[$s]['rules']['like'] !== [])) {
						$this->delete($uid, $n);
					}
				}
			}
			$this->keepUndo($uid, null);
		});
		unset($this->setsOf[$uid], $this->nodesOf[$uid]);
		return ['ok' => true];
	}

	// ------------------------------------------------------------------ the same tabs again

	/** The names of the tabs below $like made below $node, too ("Bills", "Craftsmen" … for another house); rules and papers stay. @return list<int> */
	public function sameTabs(string $uid, int $node, int $like): array {
		$this->own($uid, $like);
		if (in_array($node, $this->subtree($this->nodes($uid), $like), true)) {
			throw new \InvalidArgumentException($this->l->t('Not into itself or one of its own tabs.'));
		}
		return OneCommit::run($this->db, function () use ($uid, $node, $like): array {
			$made = [];
			$nodes = $this->nodes($uid);
			$walk = function (int $from, int $to) use (&$walk, &$made, $nodes, $uid): void {
				foreach ($nodes as $n) {   // commits: a handful of tabs, inside the one commit
					if ($n['parent'] === $from && $this->own($uid, $to)['depth'] < self::MAX_DEPTH) {
						$id = $this->add($uid, $to, $n['name']);
						if ($n['rules']['auto'] !== []) {
							$this->set($uid, $id, null, self::cleanRules(['auto' => $n['rules']['auto']]));   // tabs by year, sender … are part of the order
						}
						$made[] = $id;
						$walk($n['id'], $id);
					}
				}
			};
			$walk($like, $node);
			return $made;
		});
	}

	// ------------------------------------------------------------------ stacks

	/**
	 * The papers of the inbox (or of a binder) laid on stacks of the same kind: same sender and type, else the same title; a stack holding
	 * several addresses, customers or meters is laid apart by them. Largest first. @return array{stacks:list<array>,singles:int,total:int,pending?:bool}
	 */
	public function stacks(string $uid, int $from = 0): array {
		$ids = array_keys($this->docsIn($uid, $from === 0 ? 'eingang' : '#' . $from) ?? []);
		$old = $this->wasOld();
		$ids = array_values(array_diff($ids, array_keys($this->privateIds($uid))));
		$total = count($ids);
		$types = array_column($this->types(), 'name', 'id');
		$groups = [];
		$bare = [];
		foreach (array_chunk($ids, 2000) as $some) {
			$cls = $this->store->classesOf($some);
			$docs = $this->store->docs($some);
			foreach ($some as $f) {
				$d = $docs[$f] ?? null;
				if ($d === null || self::isPicture((string)$d['mimetype'], (string)$d['path'])) {
					continue;
				}
				$sender = trim((string)($cls[$f][1] ?? ''));
				$type = (string)($cls[$f][0] ?? '');
				$gist = $sender === '' ? Alike::gist((string)($cls[$f][3] ?? '')) ?: (Alike::gist((string)($d['title'] ?? '')) ?: Alike::gist((string)$d['name'])) : '';
				if ($sender === '' && count(Alike::handles($gist)) < 2) {
					if (count($bare) < 5000) {
						$bare[$f] = $type;   // neither sender nor a title that says something: by the lines on top, below
					}
					continue;
				}
				$k = ($sender !== '' ? 's:' . DocTypes::sameName($sender) : 't:' . Alike::norm($gist)) . '|' . $type;
				$groups[$k] ??= ['marks' => array_merge([$sender !== '' ? ['sender', $sender] : ['text', $gist]], $type !== '' ? [['type', $type]] : []),
					'name' => $sender !== '' ? $sender : $gist, 'sub' => (string)($types[$type] ?? ''), 'ids' => []];
				$groups[$k]['ids'][] = $f;
			}
		}
		foreach ($this->byLines($bare) as $k => $g) {
			$groups[$k] = $g + ['sub' => ''];
		}
		$groups = array_filter($groups, fn ($g) => count($g['ids']) >= 2);
		usort($groups, fn ($a, $b) => count($b['ids']) <=> count($a['ids']));
		$out = [];
		foreach (array_slice($groups, 0, 100) as $g) {
			array_push($out, ...$this->apart($g));
		}
		$out = array_values(array_filter($out, fn ($g) => count($g['ids']) >= 2 && self::tells(Alike::cleanMarks($g['marks']))));
		usort($out, fn ($a, $b) => count($b['ids']) <=> count($a['ids']));
		$out = array_slice($out, 0, 100);
		$on = array_sum(array_map(fn ($g) => count($g['ids']), $out));
		return ['stacks' => array_map(fn ($g) => ['name' => $g['name'], 'sub' => $g['sub'], 'n' => count($g['ids']), 'id' => $g['ids'][0], 'marks' => Alike::cleanMarks(array_map(fn ($m) => $m[0] === 'text' ? [$m[0], $m[1], -1] : $m, $g['marks'])),   // the whole stack: anywhere
			
			'docs' => $this->rowsFor(array_slice($g['ids'], 0, 30))], $out), 'singles' => $total - $on, 'total' => $total] + ($old ? ['pending' => true] : []);
	}

	/** Papers told by nothing but their text: those sharing the same two lines on top (or one of several words). @param array<int,string> $bare file id => type */
	private function byLines(array $bare): array {
		$of = [];
		$n = [];
		foreach (array_chunk(array_keys($bare), 200) as $some) {
			foreach ($this->store->heads($some, 2000, false) as $f => $head) {
				$head = Alike::page($head);
				foreach (Alike::lines($head, 12) as $l) {
					$g = mb_strlen($l, 'UTF-8') <= 80 ? Alike::gist($l) : '';
					if (mb_strlen($g, 'UTF-8') >= 8 && !isset($of[$f][$g])) {
						$of[$f][$g] = true;
						$n[$g] = ($n[$g] ?? 0) + 1;
					}
				}
			}
		}
		$out = [];
		foreach ($of as $f => $gs) {
			$gs = array_filter(array_keys($gs), fn ($g) => $n[$g] >= 2);
			usort($gs, fn ($a, $b) => [$n[$b], $a] <=> [$n[$a], $b]);
			$gs = array_slice($gs, 0, 2);
			if ($gs !== []) {
				$k = 'l:' . implode('|', $gs);
				$out[$k] ??= ['marks' => array_map(fn ($g) => ['text', $g], $gs), 'name' => implode(' · ', $gs), 'ids' => []];
				$out[$k]['ids'][] = $f;
			}
		}
		return $out;
	}

	/** One stack by the kind of anchor that parts it: most papers have one, several of them share each. @return list<array> */
	private function apart(array $g): array {
		if (count($g['ids']) < 3 || count($g['ids']) > 500) {
			return [$g];
		}
		$slots = [];
		foreach (array_chunk($g['ids'], 100) as $some) {
			foreach ($this->store->heads($some, 3000, false) as $f => $head) {
				$had = [];
				foreach (Alike::anchors($head) as $n => $x) {
					if (!isset($had[$x['slot']]) || $had[$x['slot']] < $x['score']) {   // the most telling one of its kind
						$had[$x['slot']] = $x['score'];
						$slots[$x['slot']][$f] = [$n, $x['value']];
					}
				}
			}
		}
		$best = null;
		foreach ($slots as $slot => $of) {
			$by = [];
			foreach ($of as $f => [$n, $v]) {
				$by[$n]['v'] = $v;
				$by[$n]['ids'][] = $f;
			}
			$shared = array_filter($by, fn ($x) => count($x['ids']) >= 2);
			$in = array_sum(array_map(fn ($x) => count($x['ids']), $shared));
			if (count($by) >= 2 && count($shared) >= 2 && $in >= 0.7 * count($g['ids'])) {
				$v = [$slot === 'place' ? 1 : 0, $in, -count($by)];
				if ($best === null || $v > $best[0]) {
					$best = [$v, $shared];
				}
			}
		}
		if ($best === null) {
			return [$g];
		}
		$out = [];
		$used = [];
		foreach ($best[1] as $x) {
			$out[] = ['marks' => array_merge($g['marks'], [['text', $x['v']]]), 'name' => $g['name'], 'sub' => trim($g['sub'] . ' · ' . $x['v'], ' ·'), 'ids' => $x['ids']];
			array_push($used, ...$x['ids']);
		}
		$rest = array_values(array_diff($g['ids'], $used));
		if (count($rest) >= 2) {
			$out[] = ['ids' => $rest] + $g;
		}
		return $out;
	}
}
