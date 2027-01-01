<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHAT OF A MAIL'S TEXT BELONGS INTO ITS CLIP (1.3.6.2, Jo: "the mail's head and the signature must not be collected; the Markdown is to be
 * built like that of the usual clips from a web page; a web address right at the beginning gives the folder's name as with a web page").
 *  1. The head of a forwarded mail at the very beginning goes, as the mail's own head does. Further down it stays: there it tells whose words follow.
 *  2. The signature goes. Sure signs first: the line "-- " (RFC 3676) and the boxes the mail programs mark (PageConverter::mail). Without them:
 *     what stands after "Mit freundlichen Grüßen" and the name, but only when it has a phone number, an address or the like. The greeting and
 *     the name stay, they are the writer's words. Better a signature left than a sentence lost: the first long paragraph ends the search.
 *     Without a greeting either (1.3.6.3, Jo: his own signature stayed whole): a drawn line ("=====", "_____", also with the first words glued
 *     to it) with nothing but short lines and a phone number or mail address below it down to the end; or, with no line at all, the short
 *     lines at the end that give two kinds of contact (phone, fax, mobile, mail …) and a name or address, as far up as no sentence stands.
 *  3. What stands behind the signature stays: a P.S. and the mail answered to ("> …", "Am … schrieb …:").
 *  4. An address counts only as the first thing in the text and written out. "View in browser" at the top of a newsletter is none.
 *     It becomes the clip's source, stands under the heading as with a web page and, alone in its line, goes from the text.
 *  5. The dialog asks for that address before the mail is fetched, from the text in the index: the same function, so both always agree.
 *  6. A web page sent to oneself: isPage().
 * Tests: server/mail_text.php, server/mail_clip.php, ui/mail_clip.js
 */
final class MailText {
	private const FORWARD = '/^\W*(-{2,}.*(forwarded|weitergeleitete|original|ursprüngliche).*-{2,}|(begin forwarded message|anfang der weitergeleiteten nachricht|weitergeleitete nachricht)\W*)$/iu';
	private const HEAD = '/^\W*(von|from|gesendet|sent|datum|date|an|to|cc|kopie|betreff|subject|antwort an|reply-to)\W{0,4}:\W/iu';
	private const QUOTED = '/^\s*(>|\W*(am|on)\s.{6,200}(schrieb|wrote|geschrieben)\b.{0,160}:?\W*$|-{2,}.*(original|ursprüngliche|forwarded|weitergeleitete).*-{2,}|\W*(von|from)\W{0,4}:\W.*@)/iu';
	private const PS = '/^\W*(p\.?\s?s\.?|nachtrag|postscript)\b/iu';
	private const DEVICE = '/^\W*(von meinem .{2,40} gesendet|gesendet (von|mit) (meinem|der|outlook|gmx|web\.de).{0,60}|sent from (my|outlook|mail|yahoo).{0,60}|get outlook for .{2,20}|outlook für .{2,20} beziehen)\W*$/iu';
	private const BYE = '/^\W*((mit |viele |liebe |beste |schöne |herzliche |freundliche |sonnige )*(freundlichen |besten |herzlichen |lieben |vielen )*gr(ü|ue)(ß|ss)e?n?|mfg|vg|lg|hochachtungsvoll|best regards|kind regards|warm regards|regards|best wishes|sincerely|yours (sincerely|faithfully|truly)|many thanks|cheers)\b.{0,40}$/iu';
	private const CONTACT = '~(\b(tel|telefon|fon|phone|mobil|mobile|handy|fax|telefax)\b\W{0,4}[+(\d]|\+\d{2}[\d\s()/.-]{6,}|https?://|\bwww\.|[\w.+-]+@[\w-]+\.[a-z]{2,}|\b(HRB|HRA|USt-?Id|Handelsregister|Registergericht|Amtsgericht|Geschäftsführer|Vorstand|Sitz der Gesellschaft|registered in|company no)\b)~iu';
	/** Kinds of contact that stand in signatures; a web address alone does not make one (lists of links end that way, too). */
	private const KINDS = [
		'~\b(tel|telefon|fon|phone)\b\W{0,6}\d~iu', '~\b(mobil|mobile|handy|cell)\b\W{0,6}\d~iu', '~\b(fax|telefax)\b\W{0,6}\d~iu', '~\+\d{2}[\d\s()/.-]{6,}~u',
		'~[\w.+-]+@[\w-]+\.[a-z]{2,}~iu', '~\b(HRB|HRA|USt-?Id|Handelsregister|Registergericht|Geschäftsführer|registered in|company no)\b~iu',
	];
	private const LINE = '/^\s*(={5,}|_{5,}|-{5,}|\*{5,}|~{5,}|#{5,}|–{3,}|—{3,}|([*_=-]\s){2,}[*_=-]\s*$)/u';
	private const LONG = 110;
	private const LEGAL = '/(vertraulich|confidential|irrtümlich|intended recipient|empfänger bestimmt|virus|ausdrucken|before printing|datenschutz)/iu';

	/** The text as Markdown without forwarded head and signature (rules 1 to 3). */
	public static function clean(string $md): string {
		$lines = preg_split('/\R/u', trim($md)) ?: [];
		$lines = self::withoutHead($lines);
		$n = count($lines);
		$said = array_map(fn ($l) => self::plain($l), $lines);
		// what is quoted from another mail has a signature of its own, that is left alone
		$end = $n;
		for ($i = 0; $i < $n; $i++) {
			if (preg_match(self::QUOTED, $said[$i])) {
				$end = $i;
				break;
			}
		}
		$from = null;
		for ($i = 0; $i < $end; $i++) {
			if (preg_match('/^--$/', $said[$i])) {
				$from = $i;
				break;
			}
		}
		$to = $end;
		if ($from !== null) {
			for ($i = $from + 1; $i < $end; $i++) {
				if (preg_match(self::PS, $said[$i])) {
					$to = $i;
					break;
				}
			}
		} else {
			[$from, $to] = self::contact($said, $end);
			$from ??= self::belowLine($lines, $said, $end) ?? self::atEnd($said, $end);
		}
		if ($from !== null) {
			array_splice($lines, $from, $to - $from, $to < $n ? [''] : []);
		}
		// "Sent from my phone": alone in its line, wherever the mail program put it
		$lines = array_filter($lines, fn ($l) => !preg_match(self::DEVICE, self::plain($l)));
		return trim((string)preg_replace("/\n{3,}/", "\n\n", implode("\n", $lines)));
	}

	/** Rule 2 without a sure sign. @param list<string> $said @return array{0:?int,1:int} the lines from – to (not included) */
	private static function contact(array $said, int $end): array {
		for ($i = $end - 1; $i >= 0; $i--) {
			if (!preg_match(self::BYE, $said[$i])) {
				continue;
			}
			$at = $i + 1;
			while ($at < $end && $said[$at] === '') {
				$at++;
			}
			$at++;   // the name
			$last = null;
			for ($j = $at; $j < $end; $j++) {
				$l = $said[$j];
				if (preg_match(self::PS, $l) || (mb_strlen($l) > self::LONG && !preg_match(self::LEGAL, $l) && !preg_match(self::CONTACT, $l))) {
					break;
				}
				if ($l !== '' && (preg_match(self::CONTACT, $l) || ($last !== null && preg_match(self::LEGAL, $l)))) {
					$last = $j;
				}
			}
			return $last === null ? [null, $end] : [$at, $last + 1];
		}
		return [null, $end];
	}

	/** How many kinds of contact these lines give; -1 when an ordinary long line is among them. @param list<string> $said */
	private static function kinds(array $said): int {
		$has = [];
		foreach ($said as $l) {
			$n = count($has);
			foreach (self::KINDS as $k => $rx) {
				// a number counts once: "+49 …" behind "Phone:" is no second kind
				if ($k === 3 && preg_match('~\b(tel|telefon|fon|phone|mobil|mobile|handy|cell|fax|telefax)\b~iu', $l)) {
					continue;
				}
				if (preg_match($rx, $l)) {
					$has[$k] = true;
				}
			}
			if (count($has) === $n && mb_strlen($l) > self::LONG && !preg_match(self::LEGAL, $l)) {
				return -1;
			}
		}
		return count($has);
	}

	/** Rule 2: the drawn line above a signature, null without. @param list<string> $lines @param list<string> $said */
	private static function belowLine(array $lines, array $said, int $end): ?int {
		for ($i = 1; $i < $end; $i++) {
			if (!preg_match(self::LINE, str_replace('\\', '', $lines[$i]))) {
				continue;
			}
			$below = array_slice($said, $i + 1, $end - $i - 1);
			$words = array_filter($below, fn ($l) => $l !== '');
			if (count($words) <= 25 && !array_filter($below, fn ($l) => (bool)preg_match(self::PS, $l)) && self::kinds($below) >= 1) {
				return $i;
			}
		}
		return null;
	}

	/** Rule 2: a signature with no sign at all, the last lines of the mail, null without. @param list<string> $said */
	private static function atEnd(array $said, int $end): ?int {
		$from = null;
		for ($i = $end - 1, $n = 0; $i >= 0 && $n < 14; $i--) {
			$l = $said[$i];
			if ($l === '') {
				continue;
			}
			// a sentence, a heading of a list ("Ruf mich an:") or a point of one ends it – but not "Musterstr. 9" or "Dr. Max Muster"
			if (preg_match(self::PS, $l) || (self::kinds([$l]) < 1 && (mb_strlen($l) > 70 || preg_match('/[.!?…:,;]["“”»)]?$|^[-•#>]\s/u', $l)))) {
				if (str_ends_with($l, ':')) {
					return null;
				}
				break;
			}
			$from = $i;
			$n++;
		}
		if ($from === null || $i < 0) {
			return null;   // the whole mail is made of such lines: then they are what it is about
		}
		$block = array_slice($said, $from, $end - $from);
		$plain = array_filter($block, fn ($l) => $l !== '' && self::kinds([$l]) < 1);
		return $plain !== [] && self::kinds($block) >= 2 ? $from : null;
	}

	/** Rule 1. @param list<string> $lines @return list<string> */
	private static function withoutHead(array $lines): array {
		$i = 0;
		$n = count($lines);
		$marked = false;
		$heads = 0;
		while ($i < $n) {
			$l = self::plain($lines[$i]);
			if ($l !== '' && !$marked && $heads === 0 && preg_match(self::FORWARD, $l)) {
				$marked = true;
			} elseif ($l !== '' && preg_match(self::HEAD, $l . ' ')) {
				$heads++;
			} elseif ($l !== '') {
				break;
			} elseif ($heads > 0) {
				break;
			}
			$i++;
		}
		return $heads >= 2 ? array_values(array_slice($lines, $i)) : $lines;
	}

	/**
	 * The web address the text begins with (rule 4), and the text without it when it stood alone in its line.
	 * @return array{0:string,1:string} ['', the text as it was] without one
	 */
	public static function address(string $md): array {
		$md = ltrim($md);
		$line = (string)strtok($md, "\n");
		$url = '';
		$rest = '';
		if (preg_match('/^\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)(.*)$/u', trim($line), $m)) {
			// a link: only when its words are an address themselves. The words, not the target: some mail services lead every link through a site
			// of their own; the target when the words are cut short ("https://example.org/a…")
			$words = str_replace('\\', '', trim($m[1]));
			if (preg_match('#^(https?://|www\.)\S+$#iu', $words)) {
				$url = preg_match('/(…|\.\.\.)$/u', $words) ? $m[2] : $words;
			}
			$rest = trim($m[3]);
		} elseif (preg_match('#^<?((?:https?://|www\.)[^\s<>]+)>?(.*)$#iu', trim($line), $m)) {
			$url = $m[1];
			$rest = trim($m[2]);
			if (preg_match('/^\[(https?:[^\]]+)\]$/u', $rest)) {
				$rest = '';   // the index's way to write a link
			}
		}
		$url = rtrim($url, '.,;');
		$url = preg_match('/^www\./i', $url) ? 'https://' . $url : $url;
		if ($url === '' || !preg_match('#^https?://[^/?\#]+\.[^/?\#]+#i', $url)) {
			return ['', $md];
		}
		return [$url, $rest === '' ? ltrim(substr($md, strlen($line))) : $md];
	}

	/** Rule 5: the address from a mail's text as the index holds it, '' without. */
	public static function addressOf(string $text): string {
		return self::address(implode("\n", self::withoutHead(preg_split('/\R/u', trim(mb_substr($text, 0, 6000))) ?: [])))[0];
	}

	/**
	 * Whom a mail is from and to, as its entry in the index ends (MailService: below the text, before what its attachments say) – THE ONE DOOR (1.3.6.82).
	 * The last such lines: a mail passed on has others in its text. @return array{0:string,1:string}
	 */
	public static function ends(string $text): array {
		$own = explode(MailService::ATT_MARK, $text, 2)[0];
		return preg_match_all('/^From: ([^\n]*)(?:\nTo: ([^\n]*))?/m', $own, $m) ? [trim((string)end($m[1])), trim((string)end($m[2]))] : ['', ''];
	}

	/**
	 * Rule 6 (1.3.6.71, Jo: an article sent to himself "is quite clearly a clip"): the mail begins with a web address and went from somebody to himself – another
	 * mailbox of his, or the same family name. Such a mail lies with the clips, has no kind of its own, and no binder's words take it. Not by the address alone:
	 * bills and newsletters begin with a link, too. @param string $text as the index holds it, the addresses at its end
	 */
	public static function isPage(string $text): bool {
		[$from, $to] = self::ends($text);
		if ($from === '' || $to === '' || self::addressOf($text) === '') {
			return false;
		}
		$words = function (string $line): array {
			$s = preg_replace('/@[^\s>,;]*/u', ' ', $line) ?? $line;   // the mail service says nothing: half the world is at the same
			return array_filter(preg_split('/[^\p{L}]+/u', mb_strtolower($s, 'UTF-8')) ?: [], fn ($w) => mb_strlen($w, 'UTF-8') > 2 && !in_array($w, ['info', 'mail', 'the', 'und', 'and', 'von'], true));
		};
		return array_intersect($words($from), $words($to)) !== [];
	}

	/** A line without what Markdown adds, to be compared. */
	private static function plain(string $l): string {
		$l = preg_replace('/!\[[^\]]*\]\([^)]*\)/u', '', $l) ?? $l;                       // pictures: a logo says nothing
		$l = preg_replace('/\[([^\]]*)\]\(\s*<?([^)\s>]*)>?[^)]*\)/u', '$1 $2', $l) ?? $l;
		$l = str_replace(['\\', '**', '__', "\u{a0}", '|'], ['', '', '', ' ', ' '], $l);
		return trim($l);
	}
}
