<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;

/**
 * FOLDERS IN A TEMPLATE ARE NOBODY ELSE'S BUSINESS (1.3.5.8, Jo: another user saw the names of folders of his own account in the
 * proposals – family names among them).
 * How they came there: a template belongs to all users, but its rules may name folders – chosen by the administrator, brought by
 * an import, or from an AI's proposals (until 1.3.6.12). They went to every user as they were.
 * RULE: whoever is not the administrator gets a folder of a template only when it is there in his own files (his own, shared with
 * him, a group folder). Then its name tells him nothing new; else it would not catch anything for him either. In doubt (his files
 * cannot be asked): not. One door: forUser(), used where a template leaves the administration (BinderService::proposal()).
 * tidy() takes them out, once, of the binders users had taken over from a template before.
 * Test: tests/server/template_folders.php
 */
class TemplateFolders {
	/**
	 * @param list<array> $nodes a template's nodes
	 * @param callable(string):bool $has the user has this folder
	 */
	public static function forUser(array $nodes, callable $has): array {
		$known = [];
		foreach ($nodes as &$n) {
			if (($n['rules']['folders'] ?? []) !== [] || ($n['rules']['lines'] ?? []) !== []) {
				$n['rules'] = self::without((array)$n['rules'], function (string $f) use (&$known, $has): bool {
					return !($known[$f] ??= $has($f));
				});
			}
		}
		return $nodes;
	}

	/** The rules without the folders that are $foreign. Nothing left to look for: no rule at all – "only invoices" alone would take all. */
	private static function without(array $r, callable $foreign): array {
		$r['folders'] = array_values(array_filter((array)($r['folders'] ?? []), fn ($f) => is_string($f) && !$foreign($f)));
		$r['lines'] = array_values(array_filter((array)($r['lines'] ?? []), fn ($l) => array_filter($l, fn ($p) => $p[0] === 'folder' && $foreign((string)$p[1])) === []));
		if ($r['folders'] === [] && $r['lines'] === [] && ($r['words'] ?? []) === [] && ($r['senders'] ?? []) === [] && ($r['years'] ?? []) === []) {
			$r['types'] = [];
			$r['media'] = '';
			$r['auto'] = [];
		}
		return $r;
	}

	/** Has this user the folder? In doubt: no. */
	public static function asker(string $uid, ?\OCP\Files\IRootFolder $root): callable {
		$home = null;
		return function (string $f) use ($uid, $root, &$home): bool {
			try {
				$home ??= $root->getUserFolder($uid);
				return $home->nodeExists(ltrim($f, '/'));
			} catch (\Throwable $e) {
				return false;
			}
		};
	}

	/**
	 * Once after the update: folders of the templates that a user does not have go out of the binders taken over. Not for
	 * administrators (they see the templates anyway; a folder of their own may be gone for a while).
	 * @return int binders changed
	 */
	public static function tidy(\OCP\IDBConnection $db, \OCP\IConfig $config, \OCP\Files\IRootFolder $root, callable $isAdmin): int {
		if ($config->getAppValue('fundus', 'template_folders', '') === '1') {
			return 0;
		}
		$named = [];
		foreach (TemplateList::every($config) as $base) {
			foreach (BinderTemplate::stored($config, $base)['nodes'] as $n) {
				foreach ((array)($n['rules']['folders'] ?? []) as $f) {
					$named[mb_strtolower((string)$f, 'UTF-8')] = true;
				}
			}
		}
		$n = 0;
		if ($named !== []) {
			$qb = $db->getQueryBuilder();
			$qb->select('id', 'uid', 'rules')->from('fundus_binder');
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			$ask = [];
			OneCommit::run($db, function () use ($db, $root, $rows, $named, $isAdmin, &$ask, &$n): void {
				foreach ($rows as $row) {
					$rules = json_decode((string)$row['rules'], true);
					$uid = (string)$row['uid'];
					if (!is_array($rules) || ($rules['folders'] ?? []) === [] || $isAdmin($uid)) {
						continue;
					}
					$ask[$uid] ??= self::asker($uid, $root);
					$new = self::without($rules, fn (string $f) => isset($named[mb_strtolower($f, 'UTF-8')]) && !$ask[$uid]($f));
					if ($new['folders'] !== $rules['folders']) {
						$qb = $db->getQueryBuilder();
						$qb->update('fundus_binder')->set('rules', $qb->createNamedParameter((string)json_encode(BinderService::cleanRules($new))))
							->where($qb->expr()->eq('id', $qb->createNamedParameter((int)$row['id'], IQueryBuilder::PARAM_INT)))->executeStatement();
						$n++;
					}
				}
			});
		}
		$config->setAppValue('fundus', 'template_folders', '1');
		return $n;
	}
}
