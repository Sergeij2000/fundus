<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE NEW FILING, ITS HEART: WHERE ONE DOCUMENT BELONGS (1.3.6.87, Jo: "build it as described"). Until then about a dozen things had a say in that, and a change
 * to one binder could empty another. Here is the one decision; it knows nothing of a database and can be read on one page.
 *
 * RULES (agreed with Jo, 02.01.)
 *  1. One place for each document, else the inbox.
 *  2. What a person filed stays there. What he took out of a binder does not come back to it by a rule.
 *  3. Every binder and tab claims by its own rule alone. Several claims: the most exact one wins –
 *     a. a folder named by itself goes first, the deeper folder before the one around it;
 *     b. then the claim that asks for more things ("sender and customer number" before "sender");
 *     c. with as many things: a number before an address, then sender or recipient, kind of document, word.
 *  4. Just as exact: on the same way down the deeper tab. Else nobody – the document waits in the inbox, with the places that fit.
 * Nothing else: no learning by itself, no "not from", no say of neighbours. Whoever wants to add something here asks Jo first.
 * For now it only works beside the present filing and changes nothing: occ fundus:newfiling (BinderNext). Test: tests/server/filing_core.php
 */
class Filing {
	public const HAND = 'hand';     // filed by a person
	public const RULE = 'rule';     // by the rule of the place
	public const TIE = 'tie';       // several fit just as well
	public const NONE = 'none';     // no rule fits

	/** How much a thing tells, rule 3c. */
	private const WORTH = ['number' => 5, 'address' => 4, 'name' => 3, 'type' => 2, 'word' => 1, 'folder' => 1];

	/** What kind of thing a part of a line is: [kind of part, value] as BinderLines has it. */
	public static function thing(string $k, string $v): string {
		if ($k === 'folder' || $k === 'type') {
			return $k;
		}
		if ($k !== 'word') {
			return 'name';
		}
		if (preg_match('/\p{L}(?:stra(?:ß|ss)e|str\.?|weg|platz|allee|gasse|ring|damm|ufer|road|street|lane|avenue)\s+\d+\s*\p{L}?$/iu', $v) || preg_match('/^(?:Am|Im|An der|Auf dem)\s.+\s\d+\s*\p{L}?$/iu', $v)) {
			return 'address';
		}
		return preg_match('/\d/', $v) && !preg_match('/^(?:19|20)\d\d$/', $v) ? 'number' : 'word';
	}

	/**
	 * How exact a claim is: [depth of a folder named by itself or 0, how many things it asks for, their worth]. Words that must not be there ask for nothing.
	 * @param list<array{0:string,1:string}> $parts @return array{0:int,1:int,2:int}
	 */
	public static function exact(array $parts): array {
		$parts = array_values(array_filter($parts, fn ($p) => !($p[0] === 'word' && str_starts_with($p[1], '-'))));
		if (count($parts) === 1 && $parts[0][0] === 'folder') {
			return [count(array_filter(explode('/', $parts[0][1]), fn ($x) => $x !== '')), 1, self::WORTH['folder']];
		}
		$worth = array_map(fn ($p) => self::WORTH[self::thing($p[0], $p[1])], $parts);
		return [0, count($parts), $worth === [] ? 0 : max($worth)];
	}

	/**
	 * The decision.
	 * @param array<int,array{0:int,1:int,2:int}> $claims node => how exact its best claim is
	 * @param list<int> $hand nodes it was filed in by a person, the deepest first
	 * @param array<int,int> $parent node => the one above it
	 * @return array{at:int,by:string,fit:list<int>} at 0: the inbox; fit: the places that fit equally well
	 */
	public static function decide(array $claims, array $hand, array $parent): array {
		if ($hand !== []) {
			return ['at' => $hand[0], 'by' => self::HAND, 'fit' => []];
		}
		if ($claims === []) {
			return ['at' => 0, 'by' => self::NONE, 'fit' => []];
		}
		$best = max($claims);
		$fit = array_keys(array_filter($claims, fn ($c) => $c === $best));
		$above = [];   // rule 4: who has one of the others below it gives way to that one
		foreach ($fit as $id) {
			for ($p = $parent[$id] ?? 0, $g = 0; $p !== 0 && $g < 20; $p = $parent[$p] ?? 0, $g++) {
				$above[$p] = true;
			}
		}
		$fit = array_values(array_filter($fit, fn ($id) => !isset($above[$id])));
		return count($fit) === 1 ? ['at' => $fit[0], 'by' => self::RULE, 'fit' => []] : ['at' => 0, 'by' => self::TIE, 'fit' => $fit];
	}
}
