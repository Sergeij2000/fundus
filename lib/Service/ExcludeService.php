<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\AppInfo\Application;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IConfig;
use OCP\IDBConnection;

/**
 * Files and folders a user does not want in the index (".DS_Store", Word lock files …).
 *
 * One pattern per line; "*" = any characters, "?" = one character, "#" starts a comment.
 * A pattern is matched against every part of the path, so it excludes files of that name
 * as well as whole folders of that name. With "/" it is a path part ("Archiv/Alt").
 * Case is ignored.
 */
class ExcludeService {

	// User-facing text (shown in the dialog), therefore in German.
	public const DEFAULTS = <<<'TXT'
# Hidden files and folders / Versteckte Dateien und Ordner (.DS_Store, ._Name, .git, .~lock.…#)
.*
# Lock and temporary files of Word, Excel, PowerPoint / Sperr- und Temporärdateien
~$*
~*.tmp
*.tmp
# System files of Windows and macOS / Systemdateien
Thumbs.db
desktop.ini
Icon?
# Unfinished uploads and downloads / Unfertige Uploads und Downloads
*.part
*.crdownload
# Developer folders: others' or generated program files / Entwickler-Ordner
node_modules
bower_components
vendor
__pycache__
venv
site-packages
Pods
DerivedData
*.framework
TXT;

	/** The block above, added once to lists the user saved before it existed (1.0.0.77). */
	private const DEV_BLOCK = "# Developer folders: others' or generated program files / Entwickler-Ordner\nnode_modules\nbower_components\nvendor\n"
		. "__pycache__\nvenv\nsite-packages\nPods\nDerivedData\n*.framework";

	/** @var array<string,string[]> uid => compiled regexes */
	private array $cache = [];

	public function __construct(
		private IConfig $config,
		private IDBConnection $db,
		private IndexStore $store,
		private QueueService $queue,
	) {
	}

	/**
	 * Removes excluded entries of all users once per version of the default list – entries
	 * recorded before the list existed (or before a default was added). Returns the number removed.
	 */
	public function cleanupAllOnce(): int {
		$want = md5(self::DEFAULTS);
		if ($this->config->getAppValue(Application::APP_ID, 'excludes_cleaned', '') === $want) {
			return 0;
		}
		$n = 0;
		foreach ($this->store->owners() as $owner) {   // commits: one per user and step of 5000
			$this->addDevBlock($owner);
			$n += $this->cleanup($owner);
		}
		$this->config->setAppValue(Application::APP_ID, 'excludes_cleaned', $want);
		return $n;
	}

	/**
	 * A user who saved an own list keeps it – the developer folders are appended once, so they
	 * apply to everyone. Who does not want them removes the lines in the dialog.
	 */
	private function addDevBlock(string $uid): void {
		$saved = $this->config->getUserValue($uid, Application::APP_ID, 'excludes', '');
		if ($saved === '' || str_contains($saved, 'Entwickler-Ordner')
			|| $this->config->getUserValue($uid, Application::APP_ID, 'excludes_dev_added', '') === '1') {
			return;
		}
		$this->setText($uid, rtrim($saved) . "\n" . self::DEV_BLOCK . "\n");
		$this->config->setUserValue($uid, Application::APP_ID, 'excludes_dev_added', '1');
	}

	public function getText(string $uid): string {
		return $this->config->getUserValue($uid, Application::APP_ID, 'excludes', self::DEFAULTS);
	}

	public function setText(string $uid, string $text): void {
		$text = str_replace("\r\n", "\n", $text);
		$this->config->setUserValue($uid, Application::APP_ID, 'excludes', mb_substr($text, 0, 20000));
		unset($this->cache[$uid]);
	}

	/** @return string[] regexes */
	private function rules(string $uid): array {
		if (isset($this->cache[$uid])) {
			return $this->cache[$uid];
		}
		$out = [];
		foreach (explode("\n", $this->getText($uid)) as $line) {
			$line = trim($line);
			if ($line === '' || str_starts_with($line, '#')) {
				continue;
			}
			$line = trim($line, '/');
			$re = '';
			foreach (preg_split('//u', $line, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
				$re .= match ($ch) {
					'*' => '[^/]*',
					'?' => '[^/]',
					default => preg_quote($ch, '~'),
				};
			}
			if ($re === '') {
				continue;
			}
			// With "/" the pattern is a path part ("Archiv/Alt"), otherwise one file or folder name.
			$out[] = str_contains($line, '/') ? '~(^|/)' . $re . '(/|$)~iu' : '~^' . $re . '$~iu';
		}
		return $this->cache[$uid] = $out;
	}

	/** True if any part of the path (folders or file name) matches a pattern of the user. */
	public function isExcluded(string $uid, string $path): bool {
		// a failed OCR result kept beside its PDF for a look (…ocrmypdf_error.pdf): not in the list and
		// the search (1.1.2.92, Jo) – it stays in the folder
		if (str_ends_with(mb_strtolower($path, 'UTF-8'), \OCA\Fundus\Service\OcrService::BAD_SUFFIX)) {
			return true;
		}
		$rules = $this->rules($uid);
		if ($rules === []) {
			return false;
		}
		$full = trim($path, '/');
		$parts = array_filter(explode('/', $full), fn ($p) => $p !== '');
		foreach ($rules as $re) {
			if (str_starts_with($re, '~(^|/)')) {
				if (preg_match($re, $full)) {
					return true;
				}
				continue;
			}
			foreach ($parts as $part) {
				if (preg_match($re, $part)) {
					return true;
				}
			}
		}
		return false;
	}

	/**
	 * Removes index entries of the user's own files that the current patterns exclude.
	 * One query reads id and path of the user's entries (in pages of 5 000), the patterns are
	 * checked here, and the hits are deleted in bulk (500 ids per statement).
	 * Returns the number removed.
	 */
	public function cleanup(string $uid): int {
		$after = 0;
		$removed = 0;
		do {   // commits: one per user and step of 5000
			$step = $this->cleanupStep($uid, $after);
			$removed += $step['removed'];
			$after = $step['last'];
		} while (!$step['done']);
		return $removed;
	}

	/**
	 * One page of the clean-up (for progress display): reads up to 5 000 entries after
	 * $after, removes the excluded ones in bulk.
	 *
	 * @return array{checked:int,removed:int,last:int,done:bool}
	 */
	public function cleanupStep(string $uid, int $after, int $limit = 5000): array {
		$last = $after;
		$hits = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'path')->from('fundus_docs')
			->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->gt('file_id', $qb->createNamedParameter($after, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))   // files only (1.1.1.120)
			->orderBy('file_id', 'ASC')
			->setMaxResults($limit);
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		foreach ($rows as $row) {
			$last = (int)$row['file_id'];
			if ($this->isExcluded($uid, (string)$row['path'])) {
				$hits[] = $last;
			}
		}
		$this->store->removeDocs($hits);
		$this->queue->dequeueMany($hits);
		return ['checked' => count($rows), 'removed' => count($hits), 'last' => $last, 'done' => count($rows) < $limit];
	}

	/** True if the new list drops a pattern of the old one (then files may come back in). */
	public function relaxes(string $old, string $new): bool {
		$norm = function (string $t): array {
			$out = [];
			foreach (explode("\n", str_replace("\r\n", "\n", $t)) as $l) {
				$l = mb_strtolower(trim(trim($l), '/'));
				if ($l !== '' && !str_starts_with($l, '#')) {
					$out[$l] = true;
				}
			}
			return $out;
		};
		return array_diff_key($norm($old), $norm($new)) !== [];
	}
}
