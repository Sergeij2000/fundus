<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\Listener\FileEventListener;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\IL10N;

/**
 * The properties of a Markdown file (its front matter between "---" lines) for the viewer's
 * "Properties" panel: source, author, date are shown, the tags can be changed.
 */
class PropsService {
	public function __construct(
		private IRootFolder $root,
		private IDBConnection $db,
		private IL10N $l,
		private Indexer $indexer,
		private IConfig $config,
	) {
	}

	/** @return array{fileId:int,mtime:int,title:string,source:string,author:string,created:string,tags:list<string>,clip:bool} */
	public function read(string $uid, int $fileId): array {
		$f = $this->file($uid, $fileId);
		return self::props((string)$f->getContent()) + ['fileId' => $fileId, 'mtime' => (int)$f->getMTime()];
	}

	/**
	 * New tags for the file. $mtime: the change time the panel was showing – if the file changed
	 * since, nothing is written (the panel loads it anew).
	 */
	public function setTags(string $uid, int $fileId, array $tags, int $mtime): array {
		$f = $this->file($uid, $fileId);
		if ($mtime > 0 && (int)$f->getMTime() !== $mtime) {
			throw new \InvalidArgumentException($this->l->t('The file was changed meanwhile – its properties are shown anew.'));
		}
		// quotes would come back changed from the front matter: left out
		$tags = array_map(fn ($t) => str_replace(['"', "'", ','], ['', '', ' '], (string)$t), $tags);
		$tags = ClipMarkdown::tags($tags);
		// the newly added ones go to the front of the recently used tags
		$before = array_map('mb_strtolower', self::props((string)$f->getContent())['tags']);
		self::touchTags($this->config, $uid, array_values(array_filter($tags, fn ($t) => !in_array(mb_strtolower($t), $before, true))));
		$md = self::withTags((string)$f->getContent(), $tags);
		FileEventListener::$indexLater = true;   // indexed right after the answer, below
		try {
			$f->putContent($md);
		} finally {
			FileEventListener::$indexLater = false;
		}
		$this->indexer->indexAfterResponse($f, $uid);
		// the change time as it is now (asked anew – the node may still hold the one from before),
		// so the next change in quick succession is not taken for one made elsewhere
		$now = $this->root->getUserFolder($uid)->getById($fileId)[0] ?? $f;
		return self::props($md) + ['fileId' => $fileId, 'mtime' => (int)$now->getMTime()];
	}

	private const RECENT_KEY = 'recent_tags';
	private const RECENT_MAX = 30;

	/** Remembers tags as just used (front of the user's list of recent tags). */
	public static function touchTags(IConfig $config, string $uid, array $tags): void {
		$tags = array_values(array_filter(array_map(fn ($t) => trim((string)$t), $tags), fn ($t) => $t !== ''));
		if (!$tags) {
			return;
		}
		$list = json_decode($config->getUserValue($uid, \OCA\Fundus\AppInfo\Application::APP_ID, self::RECENT_KEY, '[]'), true);
		$list = is_array($list) ? $list : [];
		foreach (array_reverse($tags) as $t) {
			$k = mb_strtolower($t);
			$list = array_values(array_filter($list, fn ($x) => is_string($x) && mb_strtolower($x) !== $k));
			array_unshift($list, $t);
		}
		$config->setUserValue($uid, \OCA\Fundus\AppInfo\Application::APP_ID, self::RECENT_KEY,
			json_encode(array_slice($list, 0, self::RECENT_MAX), JSON_UNESCAPED_UNICODE));
	}

	/**
	 * Recently used tags, newest first: the ones set or collected lately, then those of the most
	 * recently changed files (so the list is not empty before the first use).
	 *
	 * @return list<string>
	 */
	public function recentTags(string $uid, int $limit = 20): array {
		$list = json_decode($this->config->getUserValue($uid, \OCA\Fundus\AppInfo\Application::APP_ID, self::RECENT_KEY, '[]'), true);
		$out = [];
		$seen = [];
		$add = function (string $t) use (&$out, &$seen) {
			$t = trim($t);
			$k = mb_strtolower($t);
			if ($t !== '' && !isset($seen[$k])) {
				$seen[$k] = true;
				$out[] = $t;
			}
		};
		foreach (is_array($list) ? $list : [] as $t) {
			if (is_string($t)) {
				$add($t);
			}
		}
		if (count($out) < $limit) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('tags')->from('fundus_docs')
				->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->neq('tags', $qb->createNamedParameter('')))
				->andWhere($qb->expr()->isNotNull('tags'))
				->orderBy('mtime', 'DESC')
				->setMaxResults(200);
			$r = $qb->executeQuery();
			while (count($out) < $limit && ($row = $r->fetch())) {
				foreach (explode(',', (string)$row['tags']) as $t) {
					$add($t);
				}
			}
			$r->closeCursor();
		}
		return array_slice($out, 0, $limit);
	}

	/**
	 * Tags the user has used, most used first (suggestions while typing).
	 *
	 * @return list<array{tag:string,n:int}>
	 */
	public function allTags(string $uid): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('tags')->from('fundus_docs')
			->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->neq('tags', $qb->createNamedParameter('')))
			->andWhere($qb->expr()->isNotNull('tags'))
			->setMaxResults(50000);
		$r = $qb->executeQuery();
		$count = [];
		$shown = [];
		while ($row = $r->fetch()) {
			foreach (explode(',', (string)$row['tags']) as $t) {
				$t = trim($t);
				if ($t === '') {
					continue;
				}
				$k = mb_strtolower($t);
				$count[$k] = ($count[$k] ?? 0) + 1;
				$shown[$k] ??= $t;
			}
		}
		$r->closeCursor();
		arsort($count);
		$out = [];
		foreach (array_slice($count, 0, 500, true) as $k => $n) {
			$out[] = ['tag' => $shown[$k], 'n' => $n];
		}
		return $out;
	}

	private function file(string $uid, int $fileId): File {
		$f = $this->root->getUserFolder($uid)->getById($fileId)[0] ?? null;
		if (!$f instanceof File || !preg_match('/\.(md|markdown|mdown)$/i', $f->getName())) {
			throw new \InvalidArgumentException($this->l->t('The file was not found.'));
		}
		if (!$f->isUpdateable()) {
			throw new \InvalidArgumentException($this->l->t('You may not change this file.'));
		}
		return $f;
	}

	/** What the panel shows, from the front matter. */
	public static function props(string $md): array {
		$out = ['title' => '', 'source' => '', 'author' => '', 'created' => '', 'tags' => [], 'clip' => false];
		[$fm] = self::split($md);
		if ($fm === null) {
			return $out;
		}
		$key = null;
		foreach (preg_split('/\r?\n/', $fm) ?: [] as $line) {
			if ($key !== null && preg_match('/^\s*-\s*(.+)$/', $line, $m)) {
				$out['tags'][] = TextExtractor::scalar(trim($m[1]));   // a tag list one per line
				continue;
			}
			$key = null;
			if (!preg_match('/^([A-Za-z0-9_\-]+)\s*:\s*(.*)$/', $line, $m)) {
				continue;
			}
			$k = strtolower($m[1]);
			$v = trim($m[2]);
			if (in_array($k, ['tags', 'tag', 'keywords'], true)) {
				if ($v === '') {
					$key = $k;
				} elseif (preg_match('/^\[(.*)\]$/', $v, $a)) {
					foreach (self::flowItems($a[1]) as $t) {
						$out['tags'][] = $t;
					}
				} else {
					foreach (preg_split('/\s*,\s*/', TextExtractor::scalar($v)) ?: [] as $t) {
						$out['tags'][] = $t;
					}
				}
			} elseif (in_array($k, ['title', 'source', 'author', 'created'], true)) {
				$out[$k] = TextExtractor::scalar($v);
			} elseif ($k === 'fundus') {
				$out['clip'] = TextExtractor::scalar($v) === 'clip';
			} elseif ($k === 'url' && $out['source'] === '') {
				$out['source'] = TextExtractor::scalar($v);
			} elseif (in_array($k, ['date'], true) && $out['created'] === '') {
				$out['created'] = TextExtractor::scalar($v);
			}
		}
		$out['tags'] = ClipMarkdown::tags($out['tags']);
		return $out;
	}

	/** Items of "[a, "b, c", 'd']" – commas inside quotes stay. */
	private static function flowItems(string $s): array {
		preg_match_all('/\s*("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\']|\'\')*\'|[^,]+)\s*(?:,|$)/', $s, $m);
		return array_values(array_filter(array_map(fn ($x) => TextExtractor::scalar(trim($x)), $m[1]), fn ($x) => $x !== ''));
	}

	/** [front matter or null, the rest of the file] */
	private static function split(string $md): array {
		if (preg_match('/\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\z)/s', $md, $m)) {
			return [$m[1], substr($md, strlen($m[0]))];
		}
		return [null, $md];
	}

	/**
	 * The file with these tags in its front matter: the old tags line (or list) is replaced where it
	 * stood, everything else stays as it is. Without front matter, one with only the tags is added.
	 */
	public static function withTags(string $md, array $tags): string {
		$line = 'tags: [' . implode(', ', array_map([ClipMarkdown::class, 'yaml'], $tags)) . ']';
		$nl = str_contains($md, "\r\n") ? "\r\n" : "\n";
		[$fm, $rest] = self::split($md);
		if ($fm === null) {
			return '---' . $nl . $line . $nl . '---' . $nl . $nl . ltrim($md, "\r\n");
		}
		$lines = preg_split('/\r?\n/', $fm) ?: [];
		$keep = [];
		$at = null;
		$inList = false;
		foreach ($lines as $l) {
			if ($inList && preg_match('/^\s*-\s/', $l)) {
				continue;   // an item of the old tag list
			}
			$inList = false;
			if (preg_match('/^(tags|tag|keywords)\s*:\s*(.*)$/i', $l, $m)) {
				$at ??= count($keep);
				$inList = trim($m[2]) === '';
				continue;
			}
			$keep[] = $l;
		}
		array_splice($keep, $at ?? count($keep), 0, [$line]);
		return '---' . $nl . implode($nl, $keep) . $nl . '---' . $nl . $rest;
	}
}
