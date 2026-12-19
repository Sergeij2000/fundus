<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\IL10N;

/**
 * An entry's type, area, sender, subject and tags as the user sees and sets them (1.2.6.55, Jo: "change type, area,
 * sender and subject of a document", the properties dialog). What the user sets stays: Fundus' recognition no
 * longer touches that field (IndexStore::HAND_*); "↺" hands it back. Tags (1.2.7.1, Jo: all in the database): for
 * every entry, Markdown files included, kept in Fundus (fundus_class.tags added, .untags taken away) – the file is
 * never written; its own tags (front matter, PDF keywords) still count unless taken away.
 */
class ClassService {
	private const FIELDS = ['doctype' => IndexStore::HAND_TYPE, 'sender' => IndexStore::HAND_SENDER, 'area' => IndexStore::HAND_AREA, 'subject' => IndexStore::HAND_SUBJECT];

	public function __construct(
		private IDBConnection $db,
		private IndexStore $store,
		private IL10N $l,
		private IConfig $config,
	) {
	}

	/** The user's own entry in the index (a file or a mail), with its text. */
	private function doc(string $uid, int $id): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'path', 'name', 'mimetype', 'title', 'tags', 'kind', 'note', 'content')->from('fundus_docs')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		if ($row === false || (string)$row['owner'] !== $uid) {
			throw new \InvalidArgumentException($this->l->t('The file was not found.'));
		}
		$row['content'] = is_resource($row['content']) ? (string)stream_get_contents($row['content']) : (string)$row['content'];
		return $row;
	}

	private static function isMd(array $d): bool {
		return (bool)preg_match('/\.(md|markdown|mdown)$/i', (string)$d['name']);
	}

	/** What recognition gives for the entry now: doctype, sender, area, subject. */
	private static function auto(array $d): array {
		[$t, $s, $a, $sub] = DocTypes::classify($d, (string)$d['content']) + [3 => ''];
		return ['doctype' => $t, 'sender' => $s, 'area' => $a, 'subject' => $sub];
	}

	/**
	 * For the dialog: the values, which of them were set by hand, what recognition would give, the tags (non-Markdown:
	 * those set in Fundus), the lists of types and areas (active ones; with the admin's names where given) and known
	 * senders.
	 */
	public function info(string $uid, int $id): array {
		$d = $this->doc($uid, $id);
		$row = $this->store->classRow($id) ?? ['doctype' => '', 'sender' => '', 'area' => '', 'subject' => '', 'manual' => 0, 'tags' => ''];
		$hand = (int)$row['manual'];
		$rules = DocRules::current();
		$list = function (string $kind) use ($rules): array {
			$out = [];
			foreach ($rules[$kind] as $e) {
				if (!$e['off']) {
					$l = DocRules::label($rules, $kind, $e['id']);
					$out[] = ['id' => $e['id'], 'name' => $l[1] ? $l[0] : ''];
				}
			}
			return $out;
		};
		$auto = self::auto($d);
		$out = ['fileId' => $id, 'md' => self::isMd($d), 'mail' => (string)$d['kind'] === MailService::KIND, 'auto' => $auto,
			'types' => $list('types'), 'areas' => $list('areas'), 'senders' => $this->senders($uid),
			// the entry's tags as they are in the index – the file's own and those set in Fundus (1.2.7.1: for every document)
			'tags' => array_values(array_filter(array_map('trim', explode(',', (string)$d['tags'])))), 'hand' => []];
		foreach (self::FIELDS as $k => $bit) {
			$out[$k] = (string)$row[$k];
			$out['hand'][$k] = (bool)($hand & $bit);
		}
		// the subject shown: set by hand, else the one recognised – which is no subject when the entry has a title of its own
		if (!$out['hand']['subject']) {
			$out['subject'] = $auto['subject'];
		}
		$out['title'] = TitleFilter::useful(isset($d['title']) ? (string)$d['title'] : null) ?? '';
		return $out;
	}

	/** Senders the user's entries have, most frequent first (suggestions). */
	private function senders(string $uid): array {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('c.sender')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_class', 'c')
				->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id')
				->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->neq('c.sender', $qb->createNamedParameter('')))
				->groupBy('c.sender')->orderBy('n', 'DESC')->setMaxResults(300);
			$r = $qb->executeQuery();
			$out = [];
			while ($row = $r->fetch()) {
				$out[] = (string)$row['sender'];
			}
			$r->closeCursor();
			return $out;
		} catch (\Throwable $e) {
			return [];
		}
	}

	/**
	 * One field set ($value) or handed back to recognition ($value null). Fields: doctype, area, sender, subject,
	 * tags (a list; not for Markdown files – those go to their front matter). The answer: info() and, after a type or
	 * area, how many other entries of the same sender have another one ('same': {field, n, sender, value}).
	 */
	public function set(string $uid, int $id, string $field, $value): array {
		$d = $this->doc($uid, $id);
		$auto = self::auto($d);
		if ($field === 'tags') {
			// Fundus leads for the tags of every document (1.2.7.1, Jo): the file is not written – a Markdown file's front
			// matter and a PDF's keywords stay as they are. Kept: the tags added in Fundus (tags) and the file's own ones
			// taken away (untags); the index holds the file's own without those, with these.
			$row = $this->store->classRow($id) ?? ['tags' => '', 'untags' => ''];
			$low = fn (array $l) => array_map(fn ($t) => mb_strtolower(trim($t), 'UTF-8'), $l);
			$list = fn (string $csv) => array_values(array_filter(array_map('trim', explode(',', $csv))));
			$oldHand = $list((string)$row['tags']);
			$fileOwn = array_values(array_merge(
				array_filter($list((string)$d['tags']), fn ($t) => !in_array(mb_strtolower($t, 'UTF-8'), $low($oldHand), true)),
				$list((string)($row['untags'] ?? ''))));
			$tags = ClipMarkdown::tags(array_map(fn ($t) => str_replace(',', ' ', (string)$t), is_array($value) ? array_slice($value, 0, 100) : []));
			$hand = array_values(array_filter($tags, fn ($t) => !in_array(mb_strtolower($t, 'UTF-8'), $low($fileOwn), true)));
			$untags = array_values(array_filter($fileOwn, fn ($t) => !in_array(mb_strtolower($t, 'UTF-8'), $low($tags), true)));
			$this->store->setClass($id, ['tags' => implode(',', $hand), 'untags' => implode(',', array_unique($untags))], [], $auto);
			$this->store->setDocTags($id, implode(',', $tags));
			$before = $low($list((string)$d['tags']));
			PropsService::touchTags($this->config, $uid, array_values(array_filter($tags, fn ($t) => !in_array(mb_strtolower($t, 'UTF-8'), $before, true))));
			$this->store->markChanged();
			return $this->info($uid, $id);
		}
		if (!isset(self::FIELDS[$field])) {
			throw new \InvalidArgumentException('field');
		}
		if ($value === null) {
			$this->store->setClass($id, [], [$field], $auto);
		} else {
			$v = trim(preg_replace('/\s+/u', ' ', (string)$value) ?? '');
			if (in_array($field, ['doctype', 'area'], true) && $v !== '' && !in_array($v, array_column(DocRules::current()[$field === 'doctype' ? 'types' : 'areas'], 'id'), true)) {
				throw new \InvalidArgumentException('unknown ' . $field);
			}
			if ($field === 'subject' && $v === '') {
				$this->store->setClass($id, [], ['subject'], $auto);   // an empty subject: the recognised one again
			} else {
				$this->store->setClass($id, [$field => $v], [], $auto);
			}
		}
		$this->store->markChanged();
		$out = $this->info($uid, $id);
		if (in_array($field, ['doctype', 'area'], true) && $value !== null && $out['sender'] !== '' && $out[$field] !== '') {
			$n = count($this->sameSender($uid, $id, $field, $out['sender'], $out[$field]));
			if ($n > 0) {
				$out['same'] = ['field' => $field, 'n' => $n, 'sender' => $out['sender'], 'value' => $out[$field]];
			}
		}
		return $out;
	}

	/** Other entries of the user from the same sender whose field differs and was not set by hand. @return list<int> */
	private function sameSender(string $uid, int $id, string $field, string $sender, string $value): array {
		$bit = self::FIELDS[$field];
		$qb = $this->db->getQueryBuilder();
		$qb->select('c.file_id', 'c.manual', 'c.' . $field)->from('fundus_class', 'c')
			->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id')
			->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->eq($qb->func()->lower('c.sender'), $qb->createNamedParameter(mb_strtolower($sender, 'UTF-8'))))
			->andWhere($qb->expr()->neq('c.file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			if (!((int)$row['manual'] & $bit) && (string)$row[$field] !== $value) {
				$out[] = (int)$row['file_id'];
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** "Also the others from this sender": their field set like this entry's, as set by hand. @return their ids */
	public function applySame(string $uid, int $id, string $field): array {
		if (!in_array($field, ['doctype', 'area'], true)) {
			throw new \InvalidArgumentException('field');
		}
		$this->doc($uid, $id);
		$row = $this->store->classRow($id);
		if ($row === null || $row['sender'] === '' || $row[$field] === '') {
			return [];
		}
		$ids = $this->sameSender($uid, $id, $field, $row['sender'], $row[$field]);
		foreach ($ids as $other) {
			$this->store->setClass($other, [$field => $row[$field]]);
		}
		if ($ids !== []) {
			$this->store->markChanged();
		}
		return $ids;
	}
}
