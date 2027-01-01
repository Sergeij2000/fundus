<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\BinderService;
use OCA\Fundus\Service\DocTypes;
use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\MailService;
use OCA\Fundus\Service\Papers;
use OCA\Fundus\Service\PrivacyService;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\ConsoleOutputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:sample <user> > file (1.3.6.76, Jo: his bills "lie all over the server") – a mixture of documents out of the whole stock, to check the recognition by real
 * papers before a version goes out instead of after. Reads only. Written out is what the recognition works with, for the reader to pass on or not: file name, title,
 * text and lines of the first page, what Fundus makes of it today. No PDF, no folder. Nothing marked private and nothing from a private folder, locked or not.
 *
 * The mixture: at most PER of one sender, so that no single one fills it; a quarter without a sender, for there something may be missing. Always the same for a
 * stock that is the same, so two versions can be compared.
 */
class Sample extends Command {
	private const PER = 3;
	private const TEXT = 6000;

	public function __construct(private IDBConnection $db, private IndexStore $store, private BinderService $binders, private PrivacyService $privacy) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:sample')->setDescription('Write a mixture of documents (first page as text, no files) to check the recognition with; reads only, nothing private')
			->addArgument('user', InputArgument::REQUIRED, 'Whose documents')
			->addOption('number', null, InputOption::VALUE_REQUIRED, 'How many', '800')
			->addOption('mails', null, InputOption::VALUE_NONE, 'Instead: who mails are from – each sender once, as written and as recognised, nothing of the mails themselves')
			->addOption('part', null, InputOption::VALUE_REQUIRED, '1, 2, 3 …: another mixture, none of its documents in the one before', '1');
	}

	/** @param array<int,string> $all id => sender, '' open @return list<int> */
	public static function choose(array $all, int $max, int $part = 1): array {
		for (; $part > 1; $part--) {
			$all = array_diff_key($all, array_flip(self::choose($all, $max)));
		}
		$ids = array_keys($all);
		usort($ids, fn ($a, $b) => md5('s' . $a) <=> md5('s' . $b));
		$open = $named = $later = $n = [];
		foreach ($ids as $id) {
			if ($all[$id] === '') {
				$open[] = $id;
			} elseif (($n[$all[$id]] = ($n[$all[$id]] ?? 0) + 1) <= self::PER) {
				$named[] = $id;
			} else {
				$later[] = $id;
			}
		}
		$out = array_slice($open, 0, intdiv($max, 4));
		$out = array_merge($out, array_slice($named, 0, $max - count($out)));
		$rest = array_merge(array_slice($open, intdiv($max, 4)), $later);
		return array_merge($out, array_slice($rest, 0, $max - count($out)));
	}

	/** Every sender of mails once (1.3.6.80, Jo: mails from "Accounting - Sample Ltd" were filed under "Accounting"; the mixture of papers could not show it). */
	private function mails(string $uid, OutputInterface $output): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select('note')->selectAlias($qb->func()->max('file_id'), 'id')->selectAlias($qb->func()->count('file_id'), 'n')->from('fundus_docs')
			->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->eq('kind', $qb->createNamedParameter(MailService::KIND)))->groupBy('note');
		$r = $qb->executeQuery();
		$all = $r->fetchAll();
		$r->closeCursor();
		usort($all, fn ($a, $b) => (int)$b['n'] <=> (int)$a['n']);
		$n = 0;
		foreach (array_chunk($all, 100) as $part) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'path', 'content')->from('fundus_docs')->where($qb->expr()->in('file_id', $qb->createNamedParameter(array_map(fn ($x) => (int)$x['id'], $part), IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			$text = [];
			while ($x = $r->fetch()) {
				if (!$this->privacy->isPrivate($uid, (string)$x['path'], (int)$x['file_id'])) {
					$text[(int)$x['file_id']] = is_resource($x['content']) ? (string)stream_get_contents($x['content']) : (string)$x['content'];
				}
			}
			$r->closeCursor();
			$was = $this->store->classesOf(array_keys($text));
			foreach ($part as $x) {
				$id = (int)$x['id'];
				if (!isset($text[$id])) {
					continue;
				}
				$own = preg_match_all('/^From: (.*)$/m', explode(MailService::ATT_MARK, $text[$id])[0], $m) ? (string)end($m[1]) : '';
				$output->writeln((string)json_encode(['n' => (int)$x['n'], 'name' => (string)$x['note'], 'from' => $own, 'was' => $was[$id][1] ?? '', 'now' => DocTypes::mailSender((string)$x['note'], $text[$id])],
					JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), OutputInterface::OUTPUT_RAW);
				$n++;
			}
		}
		if ($output instanceof ConsoleOutputInterface) {
			$output->getErrorOutput()->writeln(number_format($n) . ' senders of mails written.');
		}
		return 0;
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$uid = (string)$input->getArgument('user');
		if ($input->getOption('mails')) {
			return $this->mails($uid, $output);
		}
		$all = [];
		for ($last = 0;;) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'path')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))->andWhere(Papers::where($qb))
				->andWhere($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))->orderBy('file_id')->setMaxResults(5000);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			if ($rows === []) {
				break;
			}
			$cls = $this->store->classesOf(array_map('intval', array_column($rows, 'file_id')));
			foreach ($rows as $x) {
				$last = (int)$x['file_id'];
				if (!$this->privacy->isPrivate($uid, (string)$x['path'], $last)) {
					$all[$last] = (string)($cls[$last][1] ?? '');
				}
			}
		}
		$n = 0;
		foreach (array_chunk(self::choose($all, max(1, min(5000, (int)$input->getOption('number'))), max(1, min(20, (int)$input->getOption('part')))), 100) as $ids) {
			$docs = $this->store->docs($ids);
			$text = $this->store->heads($ids, self::TEXT, false);
			$cls = $this->store->classesOf($ids);
			$pages = $this->store->paper()->pagesOf($ids);
			$roles = $this->store->paper()->rolesOf($ids);
			$places = $this->binders->placesOf($uid, $ids, [], true);
			foreach ($ids as $id) {
				$d = $docs[$id];
				$output->writeln((string)json_encode(['id' => $id, 'name' => $d['name'], 'title' => $d['title'], 'mimetype' => $d['mimetype'], 'kind' => $d['kind'], 'text' => $text[$id] ?? '',
					'page' => $pages[$id][0] ?? null, 'type' => $cls[$id][0] ?? '', 'sender' => $cls[$id][1] ?? '', 'hand' => (int)($cls[$id][4] ?? 0), 'to' => $roles[$id]['to'] ?? '', 'from' => $roles[$id]['fromFrom'] ?? '',
					'places' => array_column($places[$id] ?? [], 'path')], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), OutputInterface::OUTPUT_RAW);
				$n++;
			}
		}
		if ($output instanceof ConsoleOutputInterface) {
			$output->getErrorOutput()->writeln(number_format($n) . ' of ' . number_format(count($all)) . ' documents written.');   // not into the file
		}
		return 0;
	}
}
