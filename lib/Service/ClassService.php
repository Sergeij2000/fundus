<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\IL10N;

/**
 * An entry's type, sender, subject and tags as the user sees and sets them (1.2.6.55, Jo: "change type, area,
 * sender and subject of a document", the properties dialog). What the user sets stays: Fundus' recognition no
 * longer touches that field (IndexStore::HAND_*); "↺" hands it back. Tags (1.2.7.1, Jo: all in the database): for
 * every entry, Markdown files included, kept in Fundus (fundus_class.tags added, .untags taken away) – the file is
 * never written; its own tags (front matter, PDF keywords) still count unless taken away.
 */
class ClassService {
	private const FIELDS = ['doctype' => IndexStore::HAND_TYPE, 'sender' => IndexStore::HAND_SENDER, 'subject' => IndexStore::HAND_SUBJECT];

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

	/** What recognition gives for the entry now: doctype, sender, subject. */
	private function auto(array $d): array {
		[$t, $s, , $sub] = DocTypes::classify($d + ['roles' => $this->store->paper()->rolesOf([(int)$d['file_id']])[(int)$d['file_id']] ?? null], (string)$d['content']) + [3 => ''];
		return ['doctype' => $t, 'sender' => $s, 'subject' => $sub];
	}

	/**
	 * For the dialog: the values, which of them were set by hand, what recognition would give, the tags (non-Markdown:
	 * those set in Fundus), the list of types (active ones; with the admin's names where given) and known
	 * senders.
	 */
	public function info(string $uid, int $id): array {
		$d = $this->doc($uid, $id);
		$row = $this->store->classRow($id) ?? ['doctype' => '', 'sender' => '', 'area' => '', 'subject' => '', 'manual' => 0, 'tags' => ''];
		$hand = (int)$row['manual'];
		$auto = $this->auto($d);
		$out = ['fileId' => $id, 'md' => self::isMd($d), 'mail' => (string)$d['kind'] === MailService::KIND, 'auto' => $auto,
			'types' => self::types(), 'senders' => $this->senders($uid),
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
		$out['paper'] = $this->paper($uid, $id, (string)$d['mimetype'] === 'application/pdf');
		$out['title'] = TitleFilter::useful(isset($d['title']) ? (string)$d['title'] : null) ?? '';
		return $out;
	}

	/**
	 * For whom and from whom the entry is (PaperRoles) – what the filing goes by, too.
	 * @return ?array{state:string} state: wait (a PDF whose places are not read yet), bare (a PDF, nothing with a place), ok; null: nothing to say
	 */
	private function paper(string $uid, int $id, bool $pdf): ?array {
		try {
			$paper = $this->store->paper();
			$r = $paper->rolesOf([$id])[$id] ?? null;
			if ($pdf && empty($r['placed'])) {
				$there = $paper->pagesOf([$id]);
				$state = array_key_exists($id, $there) ? 'bare' : 'wait';
			}
			if ($r === null) {
				return $pdf ? ['state' => $state ?? 'bare'] : null;
			}
			if ($r['to'] === '' && empty($r['placed'])) {
				return $pdf ? ['state' => $state ?? 'bare'] : null;
			}
			$p = PaperRoles::patient($r['near'], \OCP\Server::get(BinderService::class)->persons($uid));
			$r = ['to' => $p !== '' ? Names::listed($p, true) : Names::listed($r['to'], $r['said']), 'toFrom' => $p !== '' ? 'patient' : $r['toFrom'], 'from' => DocTypes::paperSender($r)] + $r;
			unset($r['near']);
			return ['state' => 'ok'] + $r;
		} catch (\Throwable $e) {
			return null;   // the table is not there yet
		}
	}

	/** The types in use, with the admin's name where there is one – for one entry and for a selection. @return list<array{id:string,name:string}> */
	private static function types(): array {
		$rules = DocRules::current();
		$out = [];
		foreach ($rules['types'] as $e) {
			if (!$e['off']) {
				$l = DocRules::label($rules, 'types', $e['id']);
				$out[] = ['id' => $e['id'], 'name' => $l[1] ? $l[0] : ''];
			}
		}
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
		$fresh = $this->apply($uid, $id, [$field => $value]);
		PropsService::touchTags($this->config, $uid, $fresh);
		$this->store->markChanged();
		$out = $this->info($uid, $id);
		if ($field === 'doctype' && $value !== null && $out['sender'] !== '' && $out[$field] !== '') {
			$n = count($this->sameSender($uid, $id, $field, $out['sender'], $out[$field]));
			if ($n > 0) {
				$out['same'] = ['field' => $field, 'n' => $n, 'sender' => $out['sender'], 'value' => $out[$field]];
			}
		}
		return $out;
	}

	/**
	 * Several fields of one entry – the one place that writes them, for the dialog of one entry (set) and of a selection
	 * (BulkService::change, 1.3.5.13). Besides the fields of set(): tagsAdd and tagsDel, tags in or out of what the entry has.
	 * Neither the recent tags nor the list's "changed" here: once for all, by the caller.
	 * @param array<string, mixed> $change field => value (null: handed back to recognition)
	 * @return list<string> tags the entry did not have before
	 */
	public function apply(string $uid, int $id, array $change): array {
		$d = $this->doc($uid, $id);
		$auto = $this->auto($d);
		if (isset($change['tagsAdd']) || isset($change['tagsDel'])) {
			$low = fn ($t) => mb_strtolower(trim((string)$t), 'UTF-8');
			$has = array_values(array_filter(array_map('trim', explode(',', (string)$d['tags']))));
			$out = array_map($low, (array)($change['tagsDel'] ?? []));
			$has = array_values(array_filter($has, fn ($t) => !in_array($low($t), $out, true)));
			foreach ((array)($change['tagsAdd'] ?? []) as $t) {
				if (!in_array($low($t), array_map($low, $has), true)) {
					$has[] = (string)$t;
				}
			}
			unset($change['tagsAdd'], $change['tagsDel']);
			$change['tags'] = $has;
		}
		$fresh = [];
		foreach ($change as $field => $value) {   // commits: at most five fields of one entry; a selection has a commit around many
			$fresh = array_merge($fresh, $this->applyField($uid, $id, (string)$field, $value, $d, $auto));
		}
		return $fresh;
	}

	/** @return list<string> tags the entry did not have before */
	private function applyField(string $uid, int $id, string $field, mixed $value, array $d, array $auto): array {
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
			$this->store->rewords($id, (string)$d['tags']);   // found at once, the ones taken away no more (1.3.5.3)
			$before = $low($list((string)$d['tags']));
			return array_values(array_filter($tags, fn ($t) => !in_array(mb_strtolower($t, 'UTF-8'), $before, true)));
		}
		if (!isset(self::FIELDS[$field])) {
			throw new \InvalidArgumentException('field');
		}
		$was = $this->store->classRow($id);
		if ($value === null) {
			$this->store->setClass($id, [], [$field], $auto);
		} else {
			$v = trim(preg_replace('/\s+/u', ' ', (string)$value) ?? '');
			if ($field === 'doctype' && $v !== '' && !in_array($v, array_column(DocRules::current()['types'], 'id'), true)) {
				throw new \InvalidArgumentException('unknown ' . $field);
			}
			if ($field === 'subject' && $v === '') {
				$this->store->setClass($id, [], ['subject'], $auto);   // an empty subject: the recognised one again
			} else {
				$this->store->setClass($id, [$field => $v], [], $auto);
			}
		}
		if ($field === 'sender' || $field === 'subject') {
			$this->store->rewords($id, (string)($was[$field] ?? ''));   // WORDS SET BY HAND in IndexStore
		}
		return [];
	}

	/**
	 * What a selection has in common (1.3.5.13): each field's value when all have the same, else null; the tags with their number.
	 * Read from the index alone – no text is recognised anew for it.
	 * @param list<int> $ids
	 */
	public function common(string $uid, array $ids): array {
		$seen = ['doctype' => [], 'sender' => [], 'subject' => []];
		$tags = [];
		$found = [];
		$mails = 0;
		foreach (array_chunk($ids, 500) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('d.file_id', 'd.kind', 'd.tags', 'c.doctype', 'c.sender', 'c.subject', 'c.manual')->from('fundus_docs', 'd')
				->leftJoin('d', 'fundus_class', 'c', $qb->expr()->eq('c.file_id', 'd.file_id'))
				->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->in('d.file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$found[] = (int)$row['file_id'];
				$mail = (string)$row['kind'] === MailService::KIND;
				$mails += $mail ? 1 : 0;
				$seen['doctype'][(string)$row['doctype']] = true;
				if (!$mail) {   // a mail's sender is its address
					$seen['sender'][(string)$row['sender']] = true;
				}
				// a subject only when set by hand – a recognised one is each entry's own
				$seen['subject'][(int)$row['manual'] & IndexStore::HAND_SUBJECT ? (string)$row['subject'] : ''] = true;
				foreach (array_unique(array_filter(array_map('trim', explode(',', (string)$row['tags'])))) as $t) {
					$k = mb_strtolower($t, 'UTF-8');
					$tags[$k] ??= ['tag' => $t, 'n' => 0];
					$tags[$k]['n']++;
				}
			}
			$r->closeCursor();
		}
		usort($tags, fn ($a, $b) => $b['n'] <=> $a['n'] ?: strcasecmp($a['tag'], $b['tag']));
		$one = fn (array $v) => count($v) === 1 ? (string)array_key_first($v) : (count($v) === 0 ? '' : null);
		return ['ids' => $found, 'n' => count($found), 'mails' => $mails, 'tags' => array_slice($tags, 0, 200), 'types' => self::types(), 'senders' => $this->senders($uid)]
			+ array_map($one, $seen);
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
		if ($field !== 'doctype') {
			throw new \InvalidArgumentException('field');
		}
		$this->doc($uid, $id);
		$row = $this->store->classRow($id);
		if ($row === null || $row['sender'] === '' || $row[$field] === '') {
			return [];
		}
		$ids = $this->sameSender($uid, $id, $field, $row['sender'], $row[$field]);
		$this->store->setClassMany($ids, [$field => $row[$field]]);
		if ($ids !== []) {
			$this->store->markChanged();
		}
		return $ids;
	}
}
