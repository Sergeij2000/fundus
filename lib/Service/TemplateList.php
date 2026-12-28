<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * Which templates of the filing binders there are and who may take them (1.3.1.9, Jo): the built-in ones and those the
 * admin makes, each offered or not, to all users or to those of certain Nextcloud groups. Kept as one JSON value
 * (fundus/binder_templates): id => on, groups (none: all users), name (own ones only). The binders of a template stand
 * in binder_template_<id> (BinderTemplate).
 */
final class TemplateList {
	/** id => name (English source) */
	public const BUILTIN = [
		'private' => 'Private person',
		'company' => 'Company',
		'teacher' => 'School – teachers',
		'schooladmin' => 'School – administration',
		'pupil' => 'School – pupils',
		'research' => 'University – teaching and research',
		'student' => 'University – students',
	];
	private const KEY = 'binder_templates';
	private const MAX = 50;

	private static function raw(IConfig $c): array {
		$v = json_decode((string)$c->getAppValue('fundus', self::KEY, ''), true);
		$v = is_array($v) ? $v : [];
		$out = [];
		foreach (array_keys(self::BUILTIN) as $id) {
			$e = is_array($v[$id] ?? null) ? $v[$id] : [];
			// as before the update: these two for everyone, the new ones when the admin wants them
			$out[$id] = ['on' => (bool)($e['on'] ?? in_array($id, ['private', 'company'], true)), 'groups' => self::strings($e['groups'] ?? [])];
		}
		foreach ($v as $id => $e) {
			if (is_array($e) && is_string($e['name'] ?? null) && !isset($out[$id])) {
				$out[(string)$id] = ['on' => (bool)($e['on'] ?? false), 'groups' => self::strings($e['groups'] ?? []), 'name' => $e['name']];
			}
		}
		return $out;
	}

	private static function keep(IConfig $c, array $all): void {
		$c->setAppValue('fundus', self::KEY, (string)json_encode((object)$all, JSON_UNESCAPED_UNICODE));
	}

	private static function strings(mixed $v): array {
		return array_values(array_unique(array_filter(array_map(fn ($x) => is_scalar($x) ? (string)$x : '', is_array($v) ? $v : []), fn ($x) => $x !== '')));
	}

	public static function exists(IConfig $c, ?string $id): bool {
		return $id !== null && $id !== '' && (isset(self::BUILTIN[$id]) || isset(self::raw($c)[$id]));
	}

	/** One the admin made. */
	public static function isOwn(string $id): bool {
		return !isset(self::BUILTIN[$id]);
	}

	public static function name(IConfig $c, string $id, callable $tr): string {
		return isset(self::BUILTIN[$id]) ? $tr(self::BUILTIN[$id]) : (string)(self::raw($c)[$id]['name'] ?? '');
	}

	/** The built-in ones in their order, then the admin's by name. */
	/** Every template there is. @return list<string> */
	public static function every(IConfig $c): array {
		return array_values(array_map('strval', self::ids(self::raw($c))));
	}

	private static function ids(array $all): array {
		$own = array_filter($all, fn ($e, $id) => self::isOwn((string)$id), ARRAY_FILTER_USE_BOTH);
		uasort($own, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		return array_merge(array_keys(self::BUILTIN), array_map('strval', array_keys($own)));
	}

	/** For the list on the admin page. A group that is gone stays named: the template must not fall to everyone. */
	public static function view(IConfig $c, callable $tr): array {
		$all = self::raw($c);
		$out = [];
		foreach (self::ids($all) as $id) {
			$out[] = ['id' => $id, 'name' => self::name($c, $id, $tr), 'own' => self::isOwn($id), 'on' => $all[$id]['on'],
				'groups' => array_map(fn ($g) => self::group($g), $all[$id]['groups'])];
		}
		return $out;
	}

	private static function manager(): ?object {   // \OCP\IGroupManager
		try {
			return \OCP\Server::get(\OCP\IGroupManager::class);
		} catch (\Throwable $e) {
			return null;
		}
	}

	private static function group(string $gid): array {
		$m = self::manager();
		$g = $m?->get($gid);
		return ['id' => $gid, 'name' => $g !== null ? $g->getDisplayName() : $gid, 'gone' => $m !== null && $g === null];
	}

	/** The groups of the Nextcloud user management: 100 at most, by name; more by typing. */
	public static function groups(string $q): array {
		$out = [];
		foreach (self::manager()?->search(trim($q), 101) ?? [] as $g) {
			$out[] = ['id' => $g->getGID(), 'name' => $g->getDisplayName()];
		}
		usort($out, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		return ['groups' => array_slice($out, 0, 100), 'more' => count($out) > 100];
	}

	/** Those offered, whoever to. @return list<string> */
	public static function offered(IConfig $c): array {
		$all = self::raw($c);
		return array_values(array_filter(self::ids($all), fn ($id) => $all[$id]['on']));
	}

	/** The templates this account may take: offered, and to all or to one of its groups. @return list<string> */
	public static function allowed(IConfig $c, string $uid): array {
		$all = self::raw($c);
		$mine = null;
		$out = [];
		foreach (self::ids($all) as $id) {
			if (!$all[$id]['on']) {
				continue;
			}
			if ($all[$id]['groups'] !== []) {
				if ($mine === null) {
					try {
						$u = \OCP\Server::get(\OCP\IUserManager::class)->get($uid);
						$mine = $u !== null ? (self::manager()?->getUserGroupIds($u) ?? []) : [];
					} catch (\Throwable $e) {
						$mine = [];
					}
				}
				if (array_intersect($all[$id]['groups'], array_map('strval', $mine)) === []) {
					continue;
				}
			}
			$out[] = $id;
		}
		return $out;
	}

	/** Offered or not, and to whom. null: as it was. */
	public static function offer(IConfig $c, string $id, ?bool $on, ?array $groups): void {
		$all = self::raw($c);
		if ($on !== null) {
			$all[$id]['on'] = $on;
		}
		if ($groups !== null) {
			$had = $all[$id]['groups'];
			$m = self::manager();
			$all[$id]['groups'] = array_slice(array_values(array_filter(self::strings($groups), fn ($g) => in_array($g, $had, true) || $m === null || $m->groupExists($g))), 0, 200);
		}
		self::keep($c, $all);
	}

	/** A name no other template has. */
	private static function cleanName(IConfig $c, string $name, callable $tr, string $self = ''): string {
		$name = mb_substr(trim(preg_replace('/\s+/u', ' ', $name) ?? ''), 0, 100, 'UTF-8');
		if ($name === '') {
			throw new \InvalidArgumentException($tr('Please enter a name.'));
		}
		foreach (self::view($c, $tr) as $t) {
			if ($t['id'] !== $self && mb_strtolower($t['name'], 'UTF-8') === mb_strtolower($name, 'UTF-8')) {
				throw new \InvalidArgumentException(str_replace('{name}', $t['name'], $tr('There is already a template “{name}”.')));
			}
		}
		return $name;
	}

	/** A new one, not offered yet: the admin fills it first. @return its id */
	public static function create(IConfig $c, string $name, callable $tr): string {
		$name = self::cleanName($c, $name, $tr);
		$all = self::raw($c);
		if (count($all) >= self::MAX) {
			throw new \InvalidArgumentException(str_replace('{n}', (string)self::MAX, $tr('At most {n} templates.')));
		}
		$id = 't' . bin2hex(random_bytes(5));
		$all[$id] = ['on' => false, 'groups' => [], 'name' => $name];
		self::keep($c, $all);
		return $id;
	}

	public static function rename(IConfig $c, string $id, string $name, callable $tr): void {
		if (!self::isOwn($id)) {
			throw new \InvalidArgumentException('built-in');
		}
		$name = self::cleanName($c, $name, $tr, $id);
		$all = self::raw($c);
		$all[$id]['name'] = $name;
		self::keep($c, $all);
	}

	public static function remove(IConfig $c, string $id): void {
		if (!self::isOwn($id)) {
			throw new \InvalidArgumentException('built-in');
		}
		$all = self::raw($c);
		unset($all[$id]);
		self::keep($c, $all);
	}
}
