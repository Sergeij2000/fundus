<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;

/**
 * What a user sees of other people's files (1.1.1.123): shares, group folders and external
 * storages, each as "storage + folder inside it + where it appears in the user's files".
 *
 * Every file is in the index once, under its owner and with the owner's path. To show it to
 * someone it is shared with, its place in the storage (file cache) is matched against these
 * mounts – one database query for many files instead of asking Nextcloud file by file (that was
 * limited to 300 files per search, and other users' private files used up the 300).
 */
class SharedAccess {
	private const CHUNK = 1000;

	/** @var array<string, list<array{storage:int, root:string, prefix:string}>> */
	private array $cache = [];

	public function __construct(
		private IRootFolder $root,
		private IDBConnection $db,
	) {
	}

	/**
	 * The user's mounts of other storages (not the own home storage).
	 * root: path inside the storage ('' = the whole storage); prefix: path in the user's files.
	 * @return list<array{storage:int, root:string, prefix:string}>
	 */
	public function mounts(string $uid): array {
		if (isset($this->cache[$uid])) {
			return $this->cache[$uid];
		}
		$out = [];
		try {
			$home = $this->root->getUserFolder($uid);
			$homeStorage = (int)$home->getStorage()->getCache()->getNumericStorageId();
			$base = '/' . $uid . '/files';
			$prefixOf = [];
			foreach ($this->root->getMountsIn($base) as $m) {
				$mp = rtrim((string)$m->getMountPoint(), '/');
				if (!str_starts_with($mp . '/', $base . '/') || $mp === $base) {
					continue;
				}
				$rid = (int)$m->getStorageRootId();
				if ($rid > 0) {
					$prefixOf[$rid] = substr($mp, strlen($base));
				}
			}
			foreach (array_chunk(array_keys($prefixOf), self::CHUNK) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->select('fileid', 'storage', 'path')->from('filecache')
					->where($qb->expr()->in('fileid', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				$r = $qb->executeQuery();
				while ($row = $r->fetch()) {
					if ((int)$row['storage'] === $homeStorage) {
						continue;   // own files: found through the owner column
					}
					$out[] = ['storage' => (int)$row['storage'], 'root' => (string)$row['path'], 'prefix' => $prefixOf[(int)$row['fileid']]];
				}
				$r->closeCursor();
			}
		} catch (\Throwable $e) {
			$out = [];   // nothing shared can be shown – own files still are
		}
		return $this->cache[$uid] = $out;
	}

	/**
	 * Path in the user's files of each of these files the user can reach through a mount.
	 * Files the user cannot reach are left out.
	 * @param int[] $ids
	 * @return array<int,string>
	 */
	public function map(string $uid, array $ids): array {
		$mounts = $this->mounts($uid);
		if ($mounts === [] || $ids === []) {
			return [];
		}
		$byStorage = [];
		foreach ($mounts as $m) {
			$byStorage[$m['storage']][] = $m;
		}
		$out = [];
		foreach (array_chunk(array_values(array_unique(array_map('intval', $ids))), self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('fileid', 'storage', 'path')->from('filecache')
				->where($qb->expr()->in('fileid', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->in('storage', $qb->createNamedParameter(array_keys($byStorage), IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$rel = self::relative((string)$row['path'], $byStorage[(int)$row['storage']] ?? []);
				if ($rel !== null) {
					$out[(int)$row['fileid']] = $rel;
				}
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** Path in the user's files of a storage path, through the first mount that holds it. */
	public static function relative(string $path, array $mounts): ?string {
		foreach ($mounts as $m) {
			$root = $m['root'];
			if ($root === '') {
				return $m['prefix'] . ($path === '' ? '' : '/' . $path);
			}
			if ($path === $root) {
				return $m['prefix'];
			}
			if (str_starts_with($path, $root . '/')) {
				return $m['prefix'] . substr($path, strlen($root));
			}
		}
		return null;
	}

	/**
	 * The mounts to look in for a folder filter (path in the user's files, '' = all): a mount inside
	 * the folder whole, a mount the folder lies in only below that folder.
	 * @return list<array{storage:int, root:string}>
	 */
	public function areas(string $uid, string $folder): array {
		$folder = trim($folder, '/');
		$out = [];
		foreach ($this->mounts($uid) as $m) {
			$pre = trim($m['prefix'], '/');
			if ($folder === '' || $pre === $folder || str_starts_with($pre . '/', $folder . '/')) {
				$out[] = ['storage' => $m['storage'], 'root' => $m['root']];
			} elseif (str_starts_with($folder . '/', $pre . '/')) {
				$sub = substr($folder, strlen($pre) + 1);
				$out[] = ['storage' => $m['storage'], 'root' => ltrim($m['root'] . '/' . $sub, '/')];
			}
		}
		return $out;
	}
}
