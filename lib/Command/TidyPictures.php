<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\CollectService;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;
use OCP\IUserManager;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:tidy-pictures <user> [--delete] — picture originals in the hidden ".pictures" folders
 * next to clips (written until 1.0.2.23) that no clip in that folder points to any more (the clip
 * was deleted). Without --delete only a list; with it they are deleted, and empty ".pictures"
 * folders too. Pictures a clip still links to (it could not embed them) stay.
 */
class TidyPictures extends Command {

	public function __construct(private IRootFolder $root, private IDBConnection $db, private IUserManager $users) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:tidy-pictures')
			->setDescription('List (or with --delete remove) picture files in .pictures folders that no clip uses any more')
			->addArgument('user', InputArgument::REQUIRED, 'User ID')
			->addOption('delete', null, InputOption::VALUE_NONE, 'Delete them (otherwise only list)');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$uid = (string)$input->getArgument('user');
		if (!$this->users->userExists($uid)) {
			$output->writeln('<error>No user "' . $uid . '" in this Nextcloud.</error>');
			return 1;
		}
		$delete = (bool)$input->getOption('delete');
		$home = $this->root->getUserFolder($uid);
		$sid = $home->getStorage()->getCache()->getNumericStorageId();
		$qb = $this->db->getQueryBuilder();
		$qb->select('path')->from('filecache')
			->where($qb->expr()->eq('storage', $qb->createNamedParameter($sid)))
			->andWhere($qb->expr()->eq('name', $qb->createNamedParameter(CollectService::IMAGES)))
			->andWhere($qb->expr()->like('path', $qb->createNamedParameter('files/%')));
		$r = $qb->executeQuery();
		$paths = [];
		while ($row = $r->fetch()) {
			$paths[] = substr((string)$row['path'], strlen('files/'));
		}
		$r->closeCursor();

		$files = 0;
		$bytes = 0;
		$folders = 0;
		foreach ($paths as $rel) {
			try {
				$dir = $home->get($rel);
				$parent = $home->get(dirname($rel) === '.' ? '' : dirname($rel));
			} catch (\Throwable $e) {
				continue;
			}
			if (!$dir instanceof Folder || !$parent instanceof Folder) {
				continue;
			}
			// every picture the clips (Markdown files) of this folder still point to
			$used = [];
			foreach ($parent->getDirectoryListing() as $n) {
				if ($n instanceof File && preg_match('/\.(md|markdown)$/i', $n->getName())) {
					$md = (string)$n->getContent();
					if (preg_match_all('#' . preg_quote(CollectService::IMAGES, '#') . '/([^)\s"\'>]+)#', $md, $m)) {
						foreach ($m[1] as $name) {
							$used[rawurldecode($name)] = true;
						}
					}
				}
			}
			$left = 0;
			foreach ($dir->getDirectoryListing() as $f) {
				if (!$f instanceof File || isset($used[$f->getName()])) {
					$left++;
					continue;
				}
				$files++;
				$bytes += (int)$f->getSize();
				$output->writeln(($delete ? 'deleted: ' : 'unused:  ') . '/' . $rel . '/' . $f->getName());
				if ($delete) {
					try {
						$f->delete();
					} catch (\OCP\Files\NotFoundException $e) {
						// deleted by someone else meanwhile
					}
				}
			}
			if ($delete && $left === 0) {
				$dir->delete();
				$folders++;
			}
		}
		$mb = round($bytes / 1048576, 1);
		if ($delete) {
			$output->writeln("$files picture file(s) deleted ($mb MB), $folders empty .pictures folder(s) removed.");
		} else {
			$output->writeln("$files picture file(s) no clip uses ($mb MB). Delete them with --delete.");
		}
		return 0;
	}
}
