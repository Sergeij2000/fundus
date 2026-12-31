<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\Service\Imap\ImapClient;
use OCA\Fundus\Service\Imap\ImapException;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\Security\ICrypto;
use Psr\Log\LoggerInterface;

/**
 * Mail accounts over IMAP (1.1.1.120, Jo): Fundus keeps only an index of the mails – sender,
 * recipients, subject, date and the text (no attachments). The mail itself is fetched from the
 * mail server when it is opened, read-only (EXAMINE, BODY.PEEK: nothing changes on the server).
 *
 * Each indexed mail is an entry in fundus_docs with the file id BASE + its row in fundus_mail, so
 * the search finds it like a file: kind 'imap', path "/<account>/<folder>/<uid>", name = subject,
 * note = the sender (shown in the list). The administrator allows the feature at all
 * (Administration settings → Fundus); each user adds accounts in the personal settings.
 */
class MailService {
	/** File ids from here on are mails (Nextcloud's own file ids stay far below). */
	public const BASE = 1000000000000000;
	public const MIME = 'message/x-fundus-imap';
	public const KIND = 'imap';
	/** Mark (column thumb) of a mail with attachments. */
	public const ATT = 'att';
	/** Text kept per mail in the index (characters) */
	private const MAX_TEXT = 20000;
	/** Bytes fetched of a text part for the index; for display more */
	private const PART_INDEX = 200000;
	private const PART_SHOW = 2000000;
	/** Largest attachment to download (bytes as stored on the mail server, before decoding). */
	private const PART_FILE = 60 * 1024 * 1024;
	private const BATCH = 40;
	/**
	 * PDF attachments read for the mail's text (1.2.6.46, Jo: invoices come as attachments – the mail's own text
	 * says little): at most this many per mail, this size each, the first characters of each.
	 */
	private const ATT_PDFS = 2;
	private const ATT_PDF_MAX = 10 * 1024 * 1024;
	private const ATT_HEAD = 4000;
	/** Where the attachment's text starts in the stored text (DocTypes reads it as the head of the mail). */
	public const ATT_MARK = "\n\nAttachment text: ";

	public function __construct(
		private IDBConnection $db,
		private IConfig $config,
		private ICrypto $crypto,
		private IndexStore $store,
		private Indexer $indexer,
		private NetPolicy $net,
		private LoggerInterface $logger,
	) {
	}

	public static function isMail(int $fileId): bool {
		return $fileId >= self::BASE;
	}

	public function allowed(): bool {
		return $this->net->mailAllowed();
	}

	// ------------------------------------------------------------------ accounts

	/** The user's accounts, without their passwords. */
	public function accounts(string $uid): array {
		$out = [];
		foreach ($this->rows($uid) as $a) {
			$out[] = $this->publicAccount($a);
		}
		return $out;
	}

	private function rows(?string $uid = null, ?int $id = null): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('*')->from('fundus_mail_acct')->orderBy('id', 'ASC');
		if ($uid !== null) {
			$qb->andWhere($qb->expr()->eq('user_id', $qb->createNamedParameter($uid)));
		}
		if ($id !== null) {
			$qb->andWhere($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)));
		}
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		return $rows;
	}

	private function publicAccount(array $a): array {
		$state = json_decode((string)($a['state'] ?? ''), true) ?: [];
		[$done, $total] = $this->counts((int)$a['id']);
		return [
			'id' => (int)$a['id'], 'label' => (string)$a['label'], 'host' => (string)$a['host'], 'port' => (int)$a['port'],
			'security' => (string)$a['security'], 'username' => (string)$a['username'], 'hasPassword' => (string)($a['secret'] ?? '') !== '',
			'folders' => json_decode((string)($a['folders'] ?? ''), true) ?: [], 'enabled' => (int)$a['enabled'] === 1,
			'error' => $state['error'] ?? null, 'errorAt' => $state['errorAt'] ?? null, 'lastSync' => $state['lastSync'] ?? null,
			'done' => $done, 'total' => $total,
			'spam' => $this->spamFolder((string)$a['user_id'], (int)$a['id']),   // 1.1.2.26
			'days' => $this->days((string)$a['user_id'], (int)$a['id']),   // 1.1.7.3
		];
	}

	/** Indexed mails and mails on the server (last count) of one account. */
	private function counts(int $acctId): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('b.id', 'b.total')->from('fundus_mail_box', 'b')
			->where($qb->expr()->eq('b.acct_id', $qb->createNamedParameter($acctId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$boxes = $r->fetchAll();
		$r->closeCursor();
		$total = 0;
		$ids = [];
		foreach ($boxes as $b) {
			$total += (int)$b['total'];
			$ids[] = (int)$b['id'];
		}
		$done = 0;
		if ($ids !== []) {
			$qb = $this->db->getQueryBuilder();
			$qb->select($qb->func()->count('*'))->from('fundus_mail')
				->where($qb->expr()->in('box_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			$done = (int)$r->fetchOne();
			$r->closeCursor();
		}
		return [$done, max($total, $done)];
	}

	/**
	 * Adds or changes an account. Without a new password the stored one stays.
	 *
	 * @return array the account as accounts() shows it
	 */
	public function saveAccount(string $uid, array $p): array {
		$id = (int)($p['id'] ?? 0);
		$old = $id > 0 ? ($this->rows($uid, $id)[0] ?? null) : null;
		if ($id > 0 && $old === null) {
			throw new \InvalidArgumentException('unknown account');
		}
		$host = trim((string)($p['host'] ?? $old['host'] ?? ''));
		if (!preg_match('/^[A-Za-z0-9.\-\[\]:]+$/', $host)) {
			throw new \InvalidArgumentException('invalid server');
		}
		$security = (string)($p['security'] ?? $old['security'] ?? 'ssl');
		if (!in_array($security, ['ssl', 'starttls', 'none'], true)) {
			throw new \InvalidArgumentException('invalid security');
		}
		$port = (int)($p['port'] ?? $old['port'] ?? ($security === 'ssl' ? 993 : 143));
		if ($port < 1 || $port > 65535) {
			throw new \InvalidArgumentException('invalid port');
		}
		$user = trim((string)($p['username'] ?? $old['username'] ?? ''));
		if ($user === '') {
			throw new \InvalidArgumentException('user missing');
		}
		$label = trim((string)($p['label'] ?? $old['label'] ?? ''));
		$label = mb_substr($label !== '' ? $label : $user, 0, 100, 'UTF-8');
		$label = str_replace('/', '-', $label);
		$folders = array_key_exists('folders', $p) ? array_values(array_unique(array_filter(array_map('strval', (array)$p['folders']), fn ($f) => $f !== '' && strlen($f) <= 255)))
			: (json_decode((string)($old['folders'] ?? ''), true) ?: []);
		$pass = array_key_exists('password', $p) && (string)$p['password'] !== '' ? (string)$p['password'] : null;
		if ($old === null && $pass === null) {
			throw new \InvalidArgumentException('password missing');
		}
		$days = array_key_exists('days', $p) ? trim((string)$p['days']) : null;
		if ($days !== null && $days !== '' && !preg_match('/^\d{1,5}$/', $days)) {
			throw new \InvalidArgumentException('invalid days');   // checked before anything is written
		}
		$enabled = array_key_exists('enabled', $p) ? ($p['enabled'] === true || $p['enabled'] === 1 || $p['enabled'] === '1' || $p['enabled'] === 'true') : ($old === null || (int)$old['enabled'] === 1);
		$values = [
			'label' => $label, 'host' => $host, 'port' => $port, 'security' => $security, 'username' => $user,
			'folders' => json_encode($folders), 'enabled' => $enabled ? 1 : 0,
		];
		if ($pass !== null) {
			$values['secret'] = $this->crypto->encrypt($pass);
		}
		$qb = $this->db->getQueryBuilder();
		if ($old === null) {
			$qb->insert('fundus_mail_acct');
			foreach ($values + ['user_id' => $uid, 'created' => time(), 'state' => '{}'] as $k => $v) {
				$qb->setValue($k, $qb->createNamedParameter($v, is_int($v) ? IQueryBuilder::PARAM_INT : IQueryBuilder::PARAM_STR));
			}
			$qb->executeStatement();
			$id = (int)$qb->getLastInsertId();
		} else {
			$qb->update('fundus_mail_acct');
			foreach ($values as $k => $v) {
				$qb->set($k, $qb->createNamedParameter($v, is_int($v) ? IQueryBuilder::PARAM_INT : IQueryBuilder::PARAM_STR));
			}
			// a new server or user: the error of the old one is gone
			$qb->set('state', $qb->createNamedParameter(json_encode(['lastSync' => (json_decode((string)$old['state'], true) ?: [])['lastSync'] ?? null])))
				->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
				->executeStatement();
			// another server or user: the old index is of another mailbox
			if ($old['host'] !== $host || $old['username'] !== $user) {
				$this->purgeAccount($id, false);
			} elseif ($old['label'] !== $label) {
				$this->relabel($id, $label);
			}
		}
		if (array_key_exists('spam', $p)) {
			$this->setSpamFolder($uid, $id, (string)$p['spam']);
		}
		if ($days !== null) {
			$this->setDays($uid, $id, $days);
		}
		return $this->publicAccount($this->rows($uid, $id)[0]);
	}

	/** Removes an account and everything Fundus knows of its mails. */
	public function deleteAccount(string $uid, int $id): void {
		if ($this->rows($uid, $id) === []) {
			throw new \InvalidArgumentException('unknown account');
		}
		$this->purgeAccount($id, true);
		$this->config->deleteUserValue($uid, 'fundus', 'mail_spam_' . $id);
		$this->config->deleteUserValue($uid, 'fundus', 'mail_days_' . $id);
	}

	/**
	 * Signs in and lists the folders – for "Fetch folder list" (with the typed values; a stored
	 * account's password is used when none is typed).
	 *
	 * @return array{folders:array,suggest:string[]}
	 */
	public function test(string $uid, array $p): array {
		$id = (int)($p['id'] ?? 0);
		$old = $id > 0 ? ($this->rows($uid, $id)[0] ?? null) : null;
		$pass = (string)($p['password'] ?? '') !== '' ? (string)$p['password'] : ($old !== null ? $this->secret($old) : '');
		$security = (string)($p['security'] ?? $old['security'] ?? 'ssl');
		$c = new ImapClient(20);
		try {
			$c->connect(trim((string)($p['host'] ?? $old['host'] ?? '')), (int)($p['port'] ?? $old['port'] ?? 993),
				in_array($security, ['ssl', 'starttls', 'none'], true) ? $security : 'ssl', trim((string)($p['username'] ?? $old['username'] ?? '')), $pass, true, self::caFile());
			$folders = $c->folders();
		} finally {
			$c->close();
		}
		$list = [];
		$suggest = [];
		foreach ($folders as $f) {
			if (in_array('\\noselect', $f['flags'], true) || in_array('\\nonexistent', $f['flags'], true)) {
				continue;
			}
			$special = '';
			foreach (['\\sent' => 'sent', '\\trash' => 'trash', '\\junk' => 'junk', '\\drafts' => 'drafts', '\\archive' => 'archive', '\\all' => 'all'] as $flag => $name) {
				if (in_array($flag, $f['flags'], true)) {
					$special = $name;
				}
			}
			if (strtoupper($f['raw']) === 'INBOX') {
				$special = 'inbox';
			}
			$list[] = ['raw' => $f['raw'], 'name' => self::displayFolder($f), 'special' => $special];
			if ($special === 'inbox' || $special === 'sent') {
				$suggest[] = $f['raw'];
			}
		}
		usort($list, fn ($a, $b) => (($b['special'] === 'inbox') <=> ($a['special'] === 'inbox')) ?: strnatcasecmp($a['name'], $b['name']));
		$junk = '';
		foreach ($list as $f) {
			if ($f['special'] === 'junk') {
				$junk = $f['raw'];   // the server's own spam folder: offered first (1.1.2.26)
			}
		}
		return ['folders' => $list, 'suggest' => $suggest, 'junk' => $junk];
	}

	private static function displayFolder(array $f): string {
		$n = $f['name'];
		if ($f['delim'] !== '' && $f['delim'] !== '/') {
			$n = str_replace($f['delim'], '/', $n);
		}
		return strtoupper($n) === 'INBOX' ? 'INBOX' : $n;
	}

	private function secret(array $a): string {
		try {
			return $this->crypto->decrypt((string)($a['secret'] ?? ''));
		} catch (\Throwable $e) {
			return '';
		}
	}

	/** For tests (1.2.0.2): the storage check and the mail server stand-in to use. */
	public ?SpaceGuard $space = null;
	/** @var (\Closure(array): ImapClient)|null */
	public ?\Closure $clientFactory = null;
	/** For the checks: reads a PDF's bytes instead of TextExtractor (1.2.6.46). */
	public ?\Closure $pdfReader = null;

	private function connect(array $a): ImapClient {
		if ($this->clientFactory !== null) {
			return ($this->clientFactory)($a);
		}
		$c = new ImapClient(30);
		$c->connect((string)$a['host'], (int)$a['port'], (string)$a['security'], (string)$a['username'], $this->secret($a), true, self::caFile());
		return $c;
	}

	/** Nextcloud's certificate list, for the TLS check of mail servers. */
	private static function caFile(): string {
		return class_exists('\OC') && isset(\OC::$SERVERROOT) ? \OC::$SERVERROOT . '/resources/config/ca-bundle.crt' : '';
	}

	private function setState(int $id, array $change): void {
		$row = $this->rows(null, $id)[0] ?? null;
		if ($row === null) {
			return;
		}
		$state = array_merge(json_decode((string)($row['state'] ?? ''), true) ?: [], $change);
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_mail_acct')->set('state', $qb->createNamedParameter(json_encode($state)))
			->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))->executeStatement();
	}

	// ------------------------------------------------------------------ indexing

	/**
	 * Indexes new mails of all accounts until $deadline (background job, occ fundus:mail).
	 *
	 * @return int mails indexed
	 */
	/**
	 * Mails indexed before 1.1.1.127 get their attachment mark once, from the line "Attachments: …"
	 * their index text ends with.
	 */
	private function markAttachments(): void {
		if ($this->config->getAppValue('fundus', 'mail_att_mark', '') === '1') {
			return;
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')->set('thumb', $qb->createNamedParameter(self::ATT))
				->where($qb->expr()->eq('kind', $qb->createNamedParameter(self::KIND)))
				->andWhere($qb->expr()->like('content', $qb->createNamedParameter('%' . $this->db->escapeLikeParameter("\nAttachments: ") . '%')));
			$qb->executeStatement();
			$this->config->setAppValue('fundus', 'mail_att_mark', '1');
		} catch (\Throwable $e) {
			$this->logger->info('Fundus mail: attachment marks later: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/*
	 * One run at a time, the background job or occ fundus:mail (1.2.7.100). Before, a mark with a time in the settings:
	 * it ran out after 15 minutes – occ fundus:mail with more minutes was then joined by the background job, both
	 * reading the same mails –, a cron process could have the old value in its memory, and after Ctrl+C no mail was
	 * read for up to 15 minutes. The database's own lock goes with the process that holds it.
	 */
	private ?WorkerLock $lock = null;

	/**
	 * Mails that count as indexed but have no entry in the index (1.2.7.100): until then a collision with the file
	 * indexer could leave such ones – they were never read again and not to be found. Forgotten once here: this run and
	 * the next ones fetch them anew, as far as they are still on the mail server.
	 */
	private function lostMailsOnce(): void {
		if ($this->config->getAppValue('fundus', 'mail_lost_fix', '') === '1') {
			return;
		}
		try {
			$r = $this->db->executeQuery('SELECT m.id FROM *PREFIX*fundus_mail m LEFT JOIN *PREFIX*fundus_docs d ON d.file_id = m.id + ' . self::BASE
				. ' WHERE d.file_id IS NULL');
			$lost = [];
			while (($id = $r->fetchOne()) !== false) {
				$lost[] = (int)$id;
			}
			$r->closeCursor();
			foreach (array_chunk($lost, 500) as $chunk) {
				DbBusy::retry($this->db, function () use ($chunk) {
					$qb = $this->db->getQueryBuilder();
					$qb->delete('fundus_mail')->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
				});
			}
			$this->config->setAppValue('fundus', 'mail_lost_fix', '1');
			$this->logger->info('Fundus mail: ' . count($lost) . ' mails without an index entry are read again', ['app' => 'fundus']);
			$this->lostFound = count($lost);
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus mail: looking for lost mails: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/** How many such mails this run found (occ fundus:mail tells it). */
	public int $lostFound = 0;

	/** @return int how many mails were indexed; -1 when another run is at it */
	public function run(float $deadline, ?string $onlyUid = null): int {
		$this->lock ??= (new WorkerLock($this->db, $this->config))->named('mail');
		if (!$this->lock->claim()) {
			return -1;
		}
		try {
			return $this->runNow($deadline, $onlyUid);
		} finally {
			$this->lock->release();
		}
	}

	private function runNow(float $deadline, ?string $onlyUid): int {
		$this->markAttachments();
		$this->lostMailsOnce();
		$this->titleRepair();
		if (!$this->allowed()) {
			$this->purgeIndex();   // switched off: no mails left in the index (1.1.5.1), cheap when there are none
			return 0;
		}
		// the server's storage full (1.2.0.2): pause – the database could not save the mails anyway;
		// goes on by itself once there is room again
		$guard = $this->space ?? \OCP\Server::get(SpaceGuard::class);
		$guard->watch();
		if ($guard->critical()) {
			return 0;
		}
		$n = 0;
		foreach ($this->rows($onlyUid) as $a) {   // commits: one per folder or batch of mails read over the network
			// every account at least for its deletions (1.1.1.139) – a little past the time, they are quick
			if ((int)$a['enabled'] !== 1 || microtime(true) > $deadline + 60) {
				continue;
			}
			$n += $this->syncAccount($a, $deadline);
		}
		// the PDFs attached to mails indexed before (1.2.6.46): with the time left
		try {
			$n += $this->attachmentBackfill($deadline);
		} catch (\Throwable $e) {
			$this->config->setAppValue('fundus', 'mail_att_error', date('c') . ' ' . get_class($e) . ': ' . $e->getMessage());
			$this->logger->warning('Fundus mail: attachments: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		}
		return $n;
	}

	private function syncAccount(array $a, float $deadline): int {
		$id = (int)$a['id'];
		$n = 0;
		try {
			$c = $this->connect($a);
		} catch (ImapException $e) {
			$this->setState($id, ['error' => $e->kind . ': ' . $e->getMessage(), 'errorAt' => time()]);
			return 0;
		}
		try {
			$all = $c->folders();
			$byRaw = [];
			foreach ($all as $f) {
				$byRaw[$f['raw']] = $f;
			}
			$chosen = json_decode((string)($a['folders'] ?? ''), true) ?: [];
			if ($chosen === []) {
				// nothing chosen yet: the inbox and the sent mails
				foreach ($all as $f) {
					if (strtoupper($f['raw']) === 'INBOX' || in_array('\\sent', $f['flags'], true)) {
						$chosen[] = $f['raw'];
					}
				}
			}
			// folders no longer chosen (or gone on the server): their mails leave the index
			foreach ($this->boxes($id) as $b) {   // commits: one per folder or batch of mails read over the network
				if (!in_array((string)$b['folder'], $chosen, true) || !isset($byRaw[(string)$b['folder']])) {
					$this->purgeBox((int)$b['id']);
				}
			}
			// first every folder's deletions (cheap: one list of numbers per folder), then the new and
			// older mails as far as the time goes (1.1.1.139): a mail deleted in any folder leaves Fundus
			// at the next run, even while a large folder is still being read
			$ready = [];
			foreach ($chosen as $raw) {   // commits: one per folder or batch of mails read over the network
				if (isset($byRaw[$raw]) && microtime(true) < $deadline + 60) {
					$ready[] = $this->pruneBox($c, $a, $byRaw[$raw]);
				}
			}
			foreach ($ready as $r) {   // commits: one per folder or batch of mails read over the network
				if (microtime(true) > $deadline) {
					break;
				}
				$n += $this->fillBox($c, $a, $r, $deadline);
			}
			$this->setState($id, ['error' => null, 'errorAt' => null, 'lastSync' => time()]);
		} catch (ImapException $e) {
			$this->setState($id, ['error' => $e->kind . ': ' . $e->getMessage(), 'errorAt' => time()]);
			$this->logger->info('Fundus mail: ' . $a['host'] . ': ' . $e->getMessage(), ['app' => 'fundus']);
		} finally {
			$c->close();
		}
		return $n;
	}

	private function boxes(int $acctId): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('*')->from('fundus_mail_box')->where($qb->expr()->eq('acct_id', $qb->createNamedParameter($acctId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		return $rows;
	}

	/**
	 * One folder: new mails first (above "top"), then older ones downwards (below "low") until
	 * all are in – so the newest mails can be found first. Mails gone from the server leave the
	 * index; a new UIDVALIDITY (the server renumbered the folder) starts the folder anew.
	 */
	private function pruneBox(ImapClient $c, array $a, array $folder): array {
		$acctId = (int)$a['id'];
		$info = $c->examine($folder['raw']);
		$box = null;
		foreach ($this->boxes($acctId) as $b) {
			if ((string)$b['folder'] === $folder['raw']) {
				$box = $b;
			}
		}
		if ($box !== null && (int)$box['validity'] !== $info['validity']) {
			$this->purgeBox((int)$box['id']);
			$box = null;
		}
		if ($box === null) {
			$qb = $this->db->getQueryBuilder();
			$qb->insert('fundus_mail_box')->values([
				'acct_id' => $qb->createNamedParameter($acctId, IQueryBuilder::PARAM_INT),
				'folder' => $qb->createNamedParameter($folder['raw']),
				'validity' => $qb->createNamedParameter($info['validity'], IQueryBuilder::PARAM_INT),
				'top' => $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT),
				'low' => $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT),
				'updated' => $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT),
			])->executeStatement();
			$box = ['id' => (int)$qb->getLastInsertId(), 'top' => 0, 'low' => 0];
		}
		$boxId = (int)$box['id'];
		// with a period set by the user (personal settings, 1.1.6.1) only the mails of the last days:
		// older ones count as gone and leave the index just below
		$days = $this->days((string)$a['user_id'], $acctId);
		$uids = $info['exists'] > 0 ? $c->allUids($days > 0 ? time() - $days * 86400 : 0) : [];
		// what the index has of this folder: gone from the server → out of the index
		$known = $this->knownUids($boxId);
		$gone = array_diff_key($known, array_flip($uids));
		if ($gone !== []) {
			$this->removeMails(array_values($gone));
		}
		// read or not (1.1.2.80): the server's flags for the mails in the index – also those read in another
		// program since the last run; a server that does not answer the question changes nothing
		$unseen = [];
		if ($uids !== []) {
			try {
				$unseen = array_flip($c->unseenUids());
				$this->takeSeen($boxId, $known, $unseen);
			} catch (ImapException $e) {
				if ($e->kind === 'connect') {
					throw $e;
				}
			} catch (\Throwable $e) {
				// the read state is an extra: it must never stop the mails themselves (1.1.2.82)
				$this->logger->warning('Fundus mail: read state not taken over: ' . $e->getMessage(), ['app' => 'fundus']);
			}
		}
		// the arrival on the server as a mail's date (1.1.2.83, Jo: "more intuitive" – the order of the
		// mail program): mails indexed before get it once per folder
		if ($known !== [] && !$this->arrivalDone($boxId)) {
			try {
				$this->takeArrival($c, $known);
				$this->arrivalDone($boxId, true);
			} catch (ImapException $e) {
				if ($e->kind === 'connect') {
					throw $e;
				}
			} catch (\Throwable $e) {
				$this->logger->warning('Fundus mail: arrival dates not taken over: ' . $e->getMessage(), ['app' => 'fundus']);
			}
		}
		$top = (int)$box['top'];
		$low = (int)$box['low'];
		if ($top === 0 && $uids !== []) {
			// a new folder: start at its newest mail and work downwards
			$top = (int)end($uids);
			$low = $top + 1;
		}
		$this->saveBox($boxId, ['total' => count($uids), 'top' => $top, 'low' => $low]);
		return ['folder' => $folder, 'boxId' => $boxId, 'uids' => $uids, 'known' => $known, 'top' => $top, 'low' => $low, 'unseen' => $unseen];
	}

	/**
	 * The read state of a folder's indexed mails as the server has it: unread ones to 0, the others to 1 –
	 * only rows that change are written.
	 *
	 * @param array<int,int> $known uid => row id
	 * @param array<int,int> $unseen uid => (anything): the mails without \Seen
	 */
	private function takeSeen(int $boxId, array $known, array $unseen): void {
		// In small steps (1.1.2.82): one statement with every unread mail of a big folder in it broke the
		// whole mail run (too many values in one query) – Jo: "no mails any more". Now the rows marked
		// unread are read first and only the differences are written, 500 at a time.
		$want0 = [];
		foreach ($unseen as $u => $_) {
			if (isset($known[$u])) {
				$want0[(int)$known[$u]] = true;
			}
		}
		$is0 = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('id')->from('fundus_mail')
			->where($qb->expr()->eq('box_id', $qb->createNamedParameter($boxId, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('seen', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			$is0[(int)$row['id']] = true;
		}
		$r->closeCursor();
		foreach ([1 => array_keys(array_diff_key($is0, $want0)), 0 => array_keys(array_diff_key($want0, $is0))] as $to => $ids) {
			foreach (array_chunk($ids, 500) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->update('fundus_mail')->set('seen', $qb->createNamedParameter($to, IQueryBuilder::PARAM_INT))
					->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
			}
		}
	}

	/**
	 * 1.1.2.83 saved mails without their subject as title (a misplaced comment cut off the line) – Jo's
	 * log: "Undefined array key title". The title is the subject, kept as the name too: taken from there,
	 * once.
	 */
	private function titleRepair(): void {
		if ($this->config->getAppValue('fundus', 'mail_title_fix', '') === '1') {
			return;
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')->set('title', 'name')
				->where($qb->expr()->eq('mimetype', $qb->createNamedParameter(self::MIME)))
				->andWhere($qb->expr()->isNull('title'))
				->executeStatement();
			$this->config->setAppValue('fundus', 'mail_title_fix', '1');
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus mail: titles not repaired: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/** The folders whose mails already carry their arrival as date (1.1.2.83); $set marks one done. */
	private function arrivalDone(int $boxId, bool $set = false): bool {
		$done = json_decode($this->config->getAppValue('fundus', 'mail_arrival', '[]'), true);
		$done = is_array($done) ? $done : [];
		if ($set && !in_array($boxId, $done, true)) {
			$done[] = $boxId;
			$this->config->setAppValue('fundus', 'mail_arrival', (string)json_encode(array_values($done)));
		}
		return in_array($boxId, $done, true);
	}

	/** The indexed mails of a folder get the time they arrived on the server as their date. */
	private function takeArrival(ImapClient $c, array $known): void {
		$want = [];
		foreach ($c->arrivals() as $u => $t) {
			if (isset($known[$u])) {
				$want[self::BASE + (int)$known[$u]] = $t;
			}
		}
		foreach (array_chunk(array_keys($want), 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'mtime')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			$change = [];
			while ($row = $r->fetch()) {
				if ((int)$row['mtime'] !== $want[(int)$row['file_id']]) {
					$change[(int)$row['file_id']] = $want[(int)$row['file_id']];
				}
			}
			$r->closeCursor();
			if ($change === []) {
				continue;
			}
			OneCommit::run($this->db, function () use ($change): void {
				foreach ($change as $fid => $t) {
					$qb = $this->db->getQueryBuilder();
					$qb->update('fundus_docs')->set('mtime', $qb->createNamedParameter($t, IQueryBuilder::PARAM_INT))
						->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fid, IQueryBuilder::PARAM_INT)))
						->executeStatement();
				}
				$this->store->tree()->refresh(array_keys($change));   // its month follows the date (DirTree, rule 2)
			});
		}
	}

	/** One mail read (opened in Fundus): its dot goes at once. */
	private function setSeen(int $rowId): void {
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_mail')->set('seen', $qb->createNamedParameter(1, IQueryBuilder::PARAM_INT))
			->where($qb->expr()->eq('id', $qb->createNamedParameter($rowId, IQueryBuilder::PARAM_INT)))
			->executeStatement();
	}

	/**
	 * Which of these mails are not read yet (1.1.2.80) – for the dot in the list.
	 *
	 * @param int[] $fileIds
	 * @return array<int,bool> file id => true
	 */
	public function unread(string $uid, array $fileIds): array {
		$rows = array_values(array_filter(array_map(fn ($f) => (int)$f - self::BASE, $fileIds), fn ($r) => $r > 0));
		$out = [];
		foreach (array_chunk($rows, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('m.id')
				->from('fundus_mail', 'm')
				->innerJoin('m', 'fundus_mail_box', 'b', $qb->expr()->eq('b.id', 'm.box_id'))
				->innerJoin('b', 'fundus_mail_acct', 'a', $qb->expr()->eq('a.id', 'b.acct_id'))
				->where($qb->expr()->in('m.id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->eq('m.seen', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->eq('a.user_id', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[self::BASE + (int)$row['id']] = true;
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** @return array<int,bool> all the user's mails not yet read (fileId => true), for the filter "Not read" with "E-mail" */
	public function unseenIds(string $uid): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('m.id')
			->from('fundus_mail', 'm')
			->innerJoin('m', 'fundus_mail_box', 'b', $qb->expr()->eq('b.id', 'm.box_id'))
			->innerJoin('b', 'fundus_mail_acct', 'a', $qb->expr()->eq('a.id', 'b.acct_id'))
			->where($qb->expr()->eq('m.seen', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('a.user_id', $qb->createNamedParameter($uid)));
		$out = [];
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			$out[self::BASE + (int)$row['id']] = true;
		}
		$r->closeCursor();
		return $out;
	}

	/** The second half of a folder's run: its new mails, then older ones, as far as the time goes. */
	private function fillBox(ImapClient $c, array $a, array $r, float $deadline): int {
		['folder' => $folder, 'boxId' => $boxId, 'uids' => $uids, 'known' => $known, 'top' => $top, 'low' => $low] = $r;
		$unseen = $r['unseen'] ?? [];
		$label = (string)$a['label'];
		$path = '/' . $label . '/' . self::displayFolder($folder);
		$n = 0;
		if (!array_filter($uids, fn ($u) => !isset($known[$u]))) {
			return 0;   // nothing new in this folder
		}
		$c->examine($folder['raw']);   // the other folders were opened meanwhile
		// new mails (above top) first, oldest of them first – they are what the user waits for
		$top0 = $top;   // the line between new and old as it was before this run
		$new = array_values(array_filter($uids, fn ($u) => $u > $top0 && !isset($known[$u])));
		foreach (array_chunk($new, self::BATCH) as $chunk) {
			if (microtime(true) > $deadline) {
				return $n;
			}
			$n += $this->indexBatch($c, (string)$a['user_id'], $boxId, $path, $chunk, $unseen);
			$top = max($top, (int)end($chunk));
			$this->saveBox($boxId, ['top' => $top]);
		}
		// then everything else not in the index, newest first: older mails below low, and gaps between low
		// and top (mails marked deleted before, or dropped by a shorter period and wanted again when the
		// period grew – 1.2.0.1: those were taken oldest first, ahead of the new mails, which then waited
		// behind thousands of old ones)
		// (below the old top: the new ones just read lie above it – with the top moved up they were read
		// a second time, 1.2.3.6)
		$old = array_reverse(array_values(array_filter($uids, fn ($u) => $u <= $top0 && !isset($known[$u]))));
		foreach (array_chunk($old, self::BATCH) as $chunk) {
			if (microtime(true) > $deadline) {
				return $n;
			}
			$n += $this->indexBatch($c, (string)$a['user_id'], $boxId, $path, $chunk, $unseen);
			$low = min($low, (int)end($chunk));
			$this->saveBox($boxId, ['low' => $low]);
		}
		return $n;
	}

	private function saveBox(int $id, array $v): void {
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_mail_box')->set('updated', $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT));
		foreach ($v as $k => $x) {
			$qb->set($k, $qb->createNamedParameter((int)$x, IQueryBuilder::PARAM_INT));
		}
		$qb->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))->executeStatement();
	}

	/** @return array<int,int> uid => row id */
	private function knownUids(int $boxId): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('id', 'uid')->from('fundus_mail')->where($qb->expr()->eq('box_id', $qb->createNamedParameter($boxId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[(int)$row['uid']] = (int)$row['id'];
		}
		$r->closeCursor();
		return $out;
	}

	/** Reads some mails (envelope, structure, text parts) and puts them into the index. */
	private function indexBatch(ImapClient $c, string $uid, int $boxId, string $path, array $uids, array $unseen = []): int {
		$metas = $c->fetchMeta($uids);
		if (!$this->boxThere($boxId)) {
			return 0;   // the account was removed while this run reads it: none of its mails back into the index
		}
		$read = [];   // read one by one, saved together (1.3.5.8): a commit for each mail took longer than reading it
		try {
			foreach ($uids as $u) {
				$this->lock?->renew();
				$m = $metas[$u] ?? null;
				if ($m === null) {
					continue;   // deleted meanwhile
				}
				$parts = ImapClient::textParts(ImapClient::leaves($m['structure']));
				$text = '';
				try {
					$want = $parts['plain'] !== [] ? $parts['plain'] : $parts['html'];
					$got = $c->fetchSections($u, array_map(fn ($p) => $p['section'], $want), self::PART_INDEX);
					foreach ($want as $p) {
						$t = ImapClient::decodePart($got[$p['section']] ?? '', $p);
						$text .= ($p['subtype'] === 'html' ? self::htmlToText($t) : $t) . "\n";
					}
				} catch (ImapException $e) {
					if ($e->kind === 'connect') {
						throw $e;
					}
					$text = '';   // a part the server would not give: the mail with its header only
				}
				$text = mb_substr(trim((string)preg_replace('/[ \t]+/u', ' ', $text)), 0, self::MAX_TEXT, 'UTF-8');
				$env = $m['envelope'];
				$from = ImapClient::addrLine($env['from']);
				$meta = 'From: ' . $from . "\nTo: " . ImapClient::addrLine($env['to']) . ($env['cc'] !== [] ? "\nCc: " . ImapClient::addrLine($env['cc']) : '');
				$names = array_map(fn ($x) => $x['name'], $parts['attachments']);
				if ($names !== []) {
					$meta .= "\nAttachments: " . implode(', ', $names);   // their names can be searched for
				}
				$subject = $env['subject'] !== '' ? $env['subject'] : '–';
				$attText = $this->attachmentText($c, (int)$u, $parts['attachments']);
				// "/<account>/<folder>/<uid>": the folder is its "directory", the uid keeps each mail apart
				// (the lists mark "opened last" by path)
				$docPath = $path . '/' . $u;
				$text = TextExtractor::stripBlobs($text);   // encoded data: no words in it (1.2.6.18, as for files)
				$weights = $this->indexer->buildWeights($subject . '.', $docPath, ['title' => $subject, 'tags' => [], 'text' => $text . $attText, 'meta' => $meta]);
				$doc = [
					'owner' => $uid, 'path' => $docPath, 'name' => $subject, 'mimetype' => self::MIME,
					'size' => $m['size'], 'mtime' => $m['internal'] ?: ($env['date'] ?: time()), 'title' => $subject, 'tags' => '',   // arrival first (1.1.2.83)
					'content' => trim($text . "\n\n" . $meta) . $attText, 'status' => IndexStore::STATUS_OK, 'schema_ver' => 0,
					// thumb 'att': the mail has attachments – the list shows a paper clip (1.1.1.127)
					'kind' => self::KIND, 'thumb' => $names !== [] ? self::ATT : null, 'note' => mb_substr($env['from'][0]['name'] ?? '' ?: ($env['from'][0]['mail'] ?? ''), 0, 255, 'UTF-8'),
				];
				$read[] = [(int)$u, isset($unseen[$u]) ? 0 : 1, $doc, $weights];
			}
		} finally {
			$n = $this->saveMails($boxId, $read);   // also those read before the connection broke off
		}
		return $n;
	}

	private function boxThere(int $boxId): bool {
		$r = $this->db->executeQuery('SELECT 1 FROM *PREFIX*fundus_mail_box WHERE id = ?', [$boxId]);
		$there = $r->fetchOne() !== false;
		$r->closeCursor();
		return $there;
	}

	/**
	 * Mails and their index entries together (1.2.7.100): before, a collision with the file indexer between the two left a
	 * mail that counted as indexed but was not to be found. Again when another process was in the way.
	 * @param list<array{0:int,1:int,2:array,3:array}> $mails uid, seen, entry, weights
	 * @return int how many were not there already
	 */
	private function saveMails(int $boxId, array $mails): int {
		if ($mails === []) {
			return 0;
		}
		return DbBusy::retry($this->db, fn () => OneCommit::run($this->db, function () use ($boxId, $mails): int {
			$n = 0;
			foreach ($mails as [$uid, $seen, $doc, $weights]) {
				$r = $this->db->executeQuery('SELECT 1 FROM *PREFIX*fundus_mail WHERE box_id = ? AND uid = ?', [$boxId, $uid]);
				$there = $r->fetchOne() !== false;
				$r->closeCursor();
				if ($there) {
					continue;
				}
				$qb = $this->db->getQueryBuilder();
				$qb->insert('fundus_mail')->values([
					'box_id' => $qb->createNamedParameter($boxId, IQueryBuilder::PARAM_INT),
					'uid' => $qb->createNamedParameter($uid, IQueryBuilder::PARAM_INT),
					'seen' => $qb->createNamedParameter($seen, IQueryBuilder::PARAM_INT),
				])->executeStatement();
				$this->store->saveDoc(['file_id' => self::BASE + (int)$qb->getLastInsertId()] + $doc, $weights);
				$n++;
			}
			return $n;
		}));
	}

	/**
	 * The text of a mail's PDF attachments, its start only (1.2.6.46): "\n\nAttachment text: <name>\n<text>" for each,
	 * '' when there is none. Fetched from the mail server; a PDF that cannot be read is left out.
	 */
	private function attachmentText(ImapClient $c, int $u, array $atts): string {
		$pdfs = array_slice(array_values(array_filter($atts, fn ($x) => ((string)$x['type'] === 'application/pdf' || preg_match('/\.pdf$/i', (string)$x['name']))
			&& (int)$x['size'] > 0 && (int)$x['size'] <= self::ATT_PDF_MAX * 4 / 3 + 4096)), 0, self::ATT_PDFS);
		if ($pdfs === []) {
			return '';
		}
		$out = '';
		try {
			$got = $c->fetchSections($u, array_map(fn ($x) => (string)$x['part'], $pdfs), (int)(self::ATT_PDF_MAX * 4 / 3) + 4096);
		} catch (ImapException $e) {
			if ($e->kind === 'connect') {
				throw $e;
			}
			return '';
		}
		foreach ($pdfs as $x) {
			$raw = (string)($got[(string)$x['part']] ?? '');
			$bin = self::decodeBinary($raw, (string)($x['encoding'] ?? $this->leafEncoding($raw)));
			if (!str_starts_with(ltrim(substr($bin, 0, 1024)), '%PDF') && !str_contains(substr($bin, 0, 1024), '%PDF')) {
				continue;
			}
			$t = $this->pdfText($bin);
			if ($t !== '') {
				$out .= self::ATT_MARK . ImapClient::mimeWords((string)$x['name']) . "\n" . $t;
			}
		}
		return $out;
	}

	/** base64 is the rule for attachments; a part that is plain PDF already stays as it is. */
	private function leafEncoding(string $raw): string {
		return str_contains(substr($raw, 0, 64), '%PDF') ? '' : 'base64';
	}

	/** Undoes the transfer encoding only – the bytes of a file, no charset turned (decodePart is for text). */
	public static function decodeBinary(string $data, string $encoding): string {
		if ($encoding === 'base64') {
			return (string)base64_decode((string)preg_replace('/[^A-Za-z0-9+\/=]/', '', $data), false);
		}
		if ($encoding === 'quoted-printable') {
			return quoted_printable_decode($data);
		}
		return $data;
	}

	/** The first characters of a PDF's text, or ''. */
	private function pdfText(string $bin): string {
		if ($this->pdfReader !== null) {
			return mb_substr((string)($this->pdfReader)($bin), 0, self::ATT_HEAD, 'UTF-8');
		}
		$tmp = tempnam(sys_get_temp_dir(), 'fundus-att-');
		if ($tmp === false) {
			return '';
		}
		try {
			file_put_contents($tmp, $bin);
			$ex = \OCP\Server::get(TextExtractor::class);
			if (!$ex->pdfAvailable()) {
				return '';
			}
			$r = $ex->pdf($tmp);
			$t = trim((string)preg_replace('/[ \t]+/u', ' ', (string)($r['text'] ?? '')));
			return mb_substr(TextExtractor::stripBlobs($t), 0, self::ATT_HEAD, 'UTF-8');
		} catch (\Throwable $e) {
			return '';
		} finally {
			@unlink($tmp);
		}
	}

	/**
	 * Mails indexed before 1.2.6.46 with attachments: their PDFs read once, in the background (newest index rows
	 * last, by row), as far as the time goes; the mail is saved anew with the text and recognised again.
	 * @return how many mails got a text
	 */
	private function attachmentBackfill(float $deadline): int {
		// batch after batch while the time lasts (1.2.6.50, Jo: "160 of 3408" – one batch of 40 per run, 7 hours in all)
		$n = 0;
		$this->attStop = false;
		while (!$this->attStop && microtime(true) < $deadline && $this->config->getAppValue('fundus', 'mail_att_done', '') !== '1') {   // commits: one per folder or batch of mails read over the network
			$before = (int)$this->config->getAppValue('fundus', 'mail_att_last', '0');
			$n += $this->attachmentBatch($deadline);
			if ((int)$this->config->getAppValue('fundus', 'mail_att_last', '0') === $before) {
				break;   // no step forward (a server not to be reached): again at the next run
			}
		}
		return $n;
	}

	/** Set when a batch ended early (time up, server not reached): no further batch in this run. */
	private bool $attStop = false;

	private function attachmentBatch(float $deadline): int {
		if ($this->config->getAppValue('fundus', 'mail_att_done', '') === '1' || microtime(true) > $deadline) {
			return 0;
		}
		$last = (int)$this->config->getAppValue('fundus', 'mail_att_last', '0');
		$qb = $this->db->getQueryBuilder();
		$qb->select('*')->from('fundus_docs')
			->where($qb->expr()->eq('kind', $qb->createNamedParameter(self::KIND)))
			->andWhere($qb->expr()->eq('thumb', $qb->createNamedParameter(self::ATT)))
			->andWhere($qb->expr()->gt('file_id', $qb->createNamedParameter(max($last, self::BASE), IQueryBuilder::PARAM_INT)))
			->orderBy('file_id')->setMaxResults(self::BATCH);
		$r = $qb->executeQuery();
		$docs = $r->fetchAll();
		$r->closeCursor();
		if ($docs === []) {
			$this->config->setAppValue('fundus', 'mail_att_done', '1');
			return 0;
		}
		// where each mail lies: account, folder, number
		$qb = $this->db->getQueryBuilder();
		$qb->select('m.id', 'm.uid', 'b.folder', 'b.acct_id')->from('fundus_mail', 'm')
			->innerJoin('m', 'fundus_mail_box', 'b', $qb->expr()->eq('b.id', 'm.box_id'))
			->where($qb->expr()->in('m.id', $qb->createNamedParameter(array_map(fn ($d) => (int)$d['file_id'] - self::BASE, $docs), IQueryBuilder::PARAM_INT_ARRAY)));
		$r = $qb->executeQuery();
		$where = [];
		while ($row = $r->fetch()) {
			$where[self::BASE + (int)$row['id']] = $row;
		}
		$r->closeCursor();
		$groups = [];
		foreach ($docs as $i => $d) {
			if (is_resource($d['content'])) {
				$docs[$i]['content'] = $d['content'] = (string)stream_get_contents($d['content']);
			}
			if (str_contains((string)$d['content'], self::ATT_MARK)) {
				continue;   // read with the mail already (indexed by 1.2.6.46 or later)
			}
			$w = $where[(int)$d['file_id']] ?? null;
			if ($w !== null) {
				$groups[(int)$w['acct_id']][(string)$w['folder']][(int)$w['uid']] = $d;
			}
		}
		$n = 0;
		foreach ($groups as $acctId => $folders) {   // commits: one per folder or batch of mails read over the network
			$a = $this->rows(null, $acctId)[0] ?? null;
			if ($a === null || (int)$a['enabled'] !== 1) {
				continue;   // switched off: its mails are left as they are
			}
			try {
				$c = $this->connect($a);
			} catch (ImapException $e) {
				$this->config->setAppValue('fundus', 'mail_att_error', date('c') . ' ' . $a['host'] . ': ' . $e->getMessage());
				$this->attStop = true;
				return $n;   // not to be reached now: again at the next run, from the same place
			}
			try {
				foreach ($folders as $folder => $mails) {
					try {
						$c->examine($folder);
						$metas = $c->fetchMeta(array_keys($mails));
					} catch (ImapException $e) {
						if ($e->kind === 'connect') {
							throw $e;
						}
						$metas = [];   // a folder gone on the server: its mails are passed (they leave at the next sync)
					}
					foreach ($mails as $u => $d) {   // commits: one per folder or batch of mails read over the network
						if (microtime(true) > $deadline) {
							$this->attStop = true;
							return $n;
						}
						$this->lock?->renew();
						$m = $metas[$u] ?? null;
						$att = $m === null ? '' : $this->attachmentText($c, $u, ImapClient::textParts(ImapClient::leaves($m['structure']))['attachments']);
						if ($att !== '') {
							$this->resave($d, $att);
							$n++;
						}
						$this->config->setAppValue('fundus', 'mail_att_last', (string)max((int)$this->config->getAppValue('fundus', 'mail_att_last', '0'), (int)$d['file_id']));
					}
				}
			} catch (ImapException $e) {
				$this->config->setAppValue('fundus', 'mail_att_error', date('c') . ' ' . $a['host'] . ': ' . $e->getMessage());
				$this->logger->info('Fundus mail: attachments of ' . $a['host'] . ': ' . $e->getMessage(), ['app' => 'fundus']);
				$this->attStop = true;
				return $n;
			} finally {
				$c->close();
			}
		}
		// rows without a place (their folder dropped meanwhile) and those read already: past them
		$this->config->setAppValue('fundus', 'mail_att_last', (string)max((int)$this->config->getAppValue('fundus', 'mail_att_last', '0'), (int)end($docs)['file_id']));
		if (count($docs) < self::BATCH) {
			$this->config->setAppValue('fundus', 'mail_att_done', '1');   // the last ones
		}
		return $n;
	}

	/** A mail of the index saved anew with its attachments' text (words, type, sender, area). */
	private function resave(array $d, string $att): void {
		$content = is_resource($d['content']) ? (string)stream_get_contents($d['content']) : (string)$d['content'];
		if (str_contains($content, self::ATT_MARK)) {
			return;
		}
		$cut = strrpos($content, "\n\nFrom: ");
		$text = $cut === false ? $content : substr($content, 0, $cut);
		$meta = $cut === false ? '' : substr($content, $cut + 2);
		$weights = $this->indexer->buildWeights((string)$d['name'] . '.', (string)$d['path'], ['title' => (string)$d['title'], 'tags' => [], 'text' => $text . $att, 'meta' => $meta]);
		$d['content'] = $content . $att;
		$d['tags'] = '';   // a mail has none of its own; those set in Fundus come back with their words (IndexStore::withHand)
		$this->store->saveDoc($d, $weights);
	}

	/**
	 * A mail sent only as HTML as plain text for the "Text" view (1.1.1.131): line breaks kept, a
	 * link's address after its words (so it can be tapped there too), no more than one empty line.
	 */
	public static function readableText(string $html): string {
		$html = preg_replace_callback('/<a\b[^>]*\bhref\s*=\s*("([^"]*)"|\'([^\']*)\')[^>]*>(.*?)<\/a>/is', function ($m) {
			$href = html_entity_decode($m[2] !== '' ? $m[2] : ($m[3] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
			$words = trim(html_entity_decode(strip_tags($m[4]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
			if (!preg_match('#^https?://#i', $href) || $words === $href || $words === '') {
				return preg_match('#^https?://#i', $href) ? $href : $m[4];
			}
			return $m[4] . ' [' . $href . ']';
		}, $html) ?? $html;
		$t = self::htmlToText($html);
		$t = str_replace("\u{00A0}", ' ', $t);
		$t = preg_replace('/[ \t]+/u', ' ', $t) ?? $t;
		$t = preg_replace('/ *\n */u', "\n", $t) ?? $t;
		$t = preg_replace('/\n{3,}/', "\n\n", $t) ?? $t;
		return trim($t);
	}

	private static function htmlToText(string $s): string {
		$s = preg_replace('/<(script|style|head|noscript)[^>]*>.*?<\/\1>/is', ' ', $s) ?? $s;
		$s = preg_replace('/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/i', "\n", $s) ?? $s;
		// cells side by side are words apart; a box that begins behind words begins a line (1.3.6.5: "one<div>two" was found as "onetwo" only)
		$s = preg_replace('/<\/t[dh]\s*>/i', ' ', $s) ?? $s;
		$s = preg_replace('/(?<=[^\s>])((?:<\/?(?:a|b|i|u|em|strong|span|font)\b[^>]*>|[ \t])*)<(?:div|p|ul|ol|li|table|blockquote|h[1-6]|section|article|address|center|dl|dt|dd)\b[^>]*>/i', "$1\n", $s) ?? $s;
		return html_entity_decode(strip_tags($s), ENT_QUOTES | ENT_HTML5, 'UTF-8');
	}

	// ------------------------------------------------------------------ removing

	/** @param int[] $rowIds rows of fundus_mail */
	private function removeMails(array $rowIds): void {
		foreach (array_chunk($rowIds, 500) as $chunk) {
			$this->store->removeDocs(array_map(fn ($r) => self::BASE + $r, $chunk));
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_mail')->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
		}
		$this->store->markChanged();
	}

	private function purgeBox(int $boxId): void {
		$this->removeMails(array_values($this->knownUids($boxId)));
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_mail_box')->where($qb->expr()->eq('id', $qb->createNamedParameter($boxId, IQueryBuilder::PARAM_INT)))->executeStatement();
	}

	/**
	 * An account's period for mails in days (1.1.7.3, Jo: set in the account itself); 0 = all. Not set
	 * yet: the user's value of 1.1.6.1 (one for all accounts) – shown in the account, so it is seen.
	 */
	public function days(string $uid, int $acctId): int {
		$v = $this->config->getUserValue($uid, 'fundus', 'mail_days_' . $acctId, '');
		if ($v === '') {
			$v = $this->config->getUserValue($uid, 'fundus', 'mail_days', '0');
		}
		return max(0, min(36500, (int)$v));
	}

	private function setDays(string $uid, int $acctId, string $d): void {
		$d = trim($d);
		if ($d !== '' && !preg_match('/^\d{1,5}$/', $d)) {
			throw new \InvalidArgumentException('invalid days');
		}
		$this->config->setUserValue($uid, 'fundus', 'mail_days_' . $acctId, (string)min(36500, (int)$d));
	}

	/**
	 * Mail switched off by the admin (1.1.5.1, Jo): every mail out of the index – the accounts (and
	 * their passwords) stay, so switched on again the mails are fetched anew. The mailboxes on the mail
	 * servers are not touched.
	 */
	public function purgeIndex(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select('id')->from('fundus_mail_box');
		$r = $qb->executeQuery();
		$ids = [];
		while ($row = $r->fetch()) {
			$ids[] = (int)$row['id'];
		}
		$r->closeCursor();
		foreach ($ids as $id) {   // commits: one per folder or batch of mails read over the network
			$this->purgeBox($id);
		}
		// what may be left without a folder row (an older version, an interrupted run)
		$qb = $this->db->getQueryBuilder();
		$qb->select('id')->from('fundus_mail');
		$r = $qb->executeQuery();
		$rest = [];
		while ($row = $r->fetch()) {
			$rest[] = (int)$row['id'];
		}
		$r->closeCursor();
		if ($rest !== []) {
			$this->removeMails($rest);
		}
		return count($ids);
	}

	private function purgeAccount(int $id, bool $andAccount): void {
		foreach ($this->boxes($id) as $b) {   // commits: one per folder or batch of mails read over the network
			$this->purgeBox((int)$b['id']);
		}
		if ($andAccount) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_mail_acct')->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))->executeStatement();
		}
	}

	/** A new account name: the path of its index entries follows ("/<name>/<folder>"). */
	private function relabel(int $id, string $label): void {
		foreach ($this->boxes($id) as $b) {   // commits: one per 500 mails
			$rows = array_values($this->knownUids((int)$b['id']));
			foreach (array_chunk($rows, 500) as $chunk) {
				$docs = $this->store->docs(array_map(fn ($r) => self::BASE + $r, $chunk));
				OneCommit::run($this->db, function () use ($docs, $label): void {
					foreach ($docs as $fid => $d) {
						$p = (string)$d['path'];
						$rest = ($i = strpos($p, '/', 1)) !== false ? substr($p, $i) : '';
						$qb = $this->db->getQueryBuilder();
						$qb->update('fundus_docs')->set('path', $qb->createNamedParameter('/' . $label . $rest))
							->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fid, IQueryBuilder::PARAM_INT)))->executeStatement();
					}
					$this->store->tree()->refresh(array_keys($docs));
				});
				$this->store->touched(array_keys($docs));   // the filing goes by folders, too (1.3.6.52)
			}
		}
		$this->store->markChanged();
	}

	// ------------------------------------------------------------------ reading one mail

	/** The mail's place on the server and its account – only the user's own. @return array{0:array,1:array} */
	private function mailRow(string $uid, int $fileId): array {
		if (!self::isMail($fileId)) {
			throw new \InvalidArgumentException('not a mail');
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select('m.uid', 'b.folder', 'a.id')
			->from('fundus_mail', 'm')
			->innerJoin('m', 'fundus_mail_box', 'b', $qb->expr()->eq('b.id', 'm.box_id'))
			->innerJoin('b', 'fundus_mail_acct', 'a', $qb->expr()->eq('a.id', 'b.acct_id'))
			->where($qb->expr()->eq('m.id', $qb->createNamedParameter($fileId - self::BASE, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('a.user_id', $qb->createNamedParameter($uid)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		if (!$row) {
			throw new \InvalidArgumentException('not found');
		}
		return [$row, $this->rows($uid, (int)$row['id'])[0]];
	}

	/**
	 * One attachment of a mail, fetched from the mail server now (1.1.1.124): name, type and bytes.
	 * Only parts the mail lists as attachments, only the user's own mails.
	 * @return array{name:string,type:string,data:string}
	 */
	public function attachment(string $uid, int $fileId, string $part): array {
		if (!preg_match('/^[0-9]+(\.[0-9]+)*$/', $part)) {
			throw new \InvalidArgumentException('no such part');
		}
		[$row, $a] = $this->mailRow($uid, $fileId);
		$c = $this->connect($a);
		try {
			$c->examine((string)$row['folder']);
			$m = $c->fetchMeta([(int)$row['uid']])[(int)$row['uid']] ?? null;
			if ($m === null) {
				throw new \InvalidArgumentException('gone');
			}
			$leaf = null;
			$leaves = ImapClient::leaves($m['structure']);
			$tp = ImapClient::textParts($leaves);
			$names = [];
			foreach ($tp['attachments'] as $att) {
				$names[$att['part']] = $att['name'];
			}
			foreach ($tp['inline'] as $cid => $sec) {
				$names[$sec] ??= 'image-' . $sec;   // pictures inside the HTML (1.1.1.125)
			}
			if (isset($names[$part])) {
				foreach ($leaves as $l) {
					if ($l['section'] === $part) {
						$leaf = $l + ['name' => $l['filename'] !== '' ? $l['filename'] : $names[$part]];
					}
				}
			}
			if ($leaf === null) {
				throw new \InvalidArgumentException('no such part');
			}
			if ($leaf['size'] > self::PART_FILE) {
				throw new \InvalidArgumentException('too large');
			}
			$raw = $c->fetchSections((int)$row['uid'], [$part], self::PART_FILE)[$part] ?? '';
		} finally {
			$c->close();
		}
		return [
			'name' => ImapClient::mimeWords((string)$leaf['name']),
			'type' => $leaf['type'] . '/' . $leaf['subtype'],
			'data' => ImapClient::decodeBytes($raw, (string)$leaf['encoding']),
		];
	}

	/**
	 * One mail for a clip (1.3.5.17, CollectService::collectMail), over ONE connection: $use gets its head, text and HTML, the pictures inside it and its
	 * attachments (names only), and a function that fetches a part's bytes – one after the other, so ten attachments never lie in
	 * memory together. The mail stays as it is on the server, also unread: collected is not read.
	 *
	 * @param callable(array,callable):mixed $use ($mail, fn (string $part): string bytes)
	 */
	public function withMail(string $uid, int $fileId, callable $use): mixed {
		[$row, $a] = $this->mailRow($uid, $fileId);
		$c = $this->connect($a);
		try {
			$c->examine((string)$row['folder']);
			$n = (int)$row['uid'];
			$m = $c->fetchMeta([$n])[$n] ?? null;
			if ($m === null) {
				$this->removeMails([$fileId - self::BASE]);
				throw new \InvalidArgumentException('gone');
			}
			$leaves = [];
			foreach (ImapClient::leaves($m['structure']) as $l) {
				$leaves[$l['section']] = $l;
			}
			$parts = ImapClient::textParts(array_values($leaves));
			$got = $c->fetchSections($n, array_map(fn ($p) => $p['section'], array_merge($parts['plain'], $parts['html'])), self::PART_SHOW);
			$text = fn (array $list) => implode("\n", array_map(fn ($p) => ImapClient::decodePart($got[$p['section']] ?? '', $p), $list));
			// a picture the HTML shows though the mail program sent it as an attachment: it is part of the text, not a file beside it
			$shown = rawurldecode($text($parts['html']));
			foreach ($leaves as $sec => $l) {
				if ($l['cid'] !== '' && $l['type'] === 'image' && !isset($parts['inline'][$l['cid']]) && stripos($shown, 'cid:' . $l['cid']) !== false) {
					$parts['inline'][$l['cid']] = (string)$sec;
					$parts['attachments'] = array_values(array_filter($parts['attachments'], fn ($x) => (string)$x['part'] !== (string)$sec));
				}
			}
			$env = $m['envelope'];
			return $use([
				'subject' => $env['subject'], 'from' => $env['from'], 'to' => $env['to'], 'cc' => $env['cc'],
				'date' => $env['date'] ?: $m['internal'], 'messageId' => trim($env['messageId']),
				'plain' => $text($parts['plain']), 'html' => $text($parts['html']),
				'flowed' => $parts['plain'] !== [] && strtolower((string)($parts['plain'][0]['params']['format'] ?? '')) === 'flowed',
				'inline' => $parts['inline'],
				'files' => array_map(fn ($x) => ['name' => ImapClient::mimeWords((string)$x['name']), 'named' => $leaves[$x['part']]['filename'] !== '',
					'type' => $x['type'], 'size' => (int)$x['size'], 'part' => $x['part']], $parts['attachments']),
				'inlineNames' => array_map(fn ($s) => ImapClient::mimeWords((string)$leaves[$s]['filename']), $parts['inline']),
			], function (string $part) use ($c, $n, $leaves): string {
				$l = $leaves[$part] ?? null;
				if ($l === null) {
					throw new \InvalidArgumentException('no such part');
				}
				if ($l['size'] > self::PART_FILE) {
					throw new \InvalidArgumentException('too large');
				}
				return ImapClient::decodeBytes($c->fetchSections($n, [$part], self::PART_FILE)[$part] ?? '', (string)$l['encoding']);
			});
		} finally {
			$c->close();
		}
	}

	/**
	 * One mail for display, fetched from the mail server now: header, text and HTML (no
	 * attachments – only their names). Only the owner's own mails.
	 */
	public function message(string $uid, int $fileId): array {
		[$row, $a] = $this->mailRow($uid, $fileId);
		$c = $this->connect($a);
		try {
			$c->examine((string)$row['folder']);
			$metas = $c->fetchMeta([(int)$row['uid']]);
			$m = $metas[(int)$row['uid']] ?? null;
			if ($m === null) {
				// deleted on the server meanwhile: out of the index too
				$this->removeMails([$fileId - self::BASE]);
				throw new \InvalidArgumentException('gone');
			}
			$parts = ImapClient::textParts(ImapClient::leaves($m['structure']));
			$want = array_merge($parts['plain'], $parts['html']);
			$got = $c->fetchSections((int)$row['uid'], array_map(fn ($p) => $p['section'], $want), self::PART_SHOW);
			// opened = read, on the mail server too (1.1.2.38, Jo) – as a mail program does; a mailbox
			// the server keeps read-only, or a refusal, does not stop the mail from showing
			try {
				$c->select((string)$row['folder']);
				$c->markSeen((int)$row['uid']);
				$this->setSeen($fileId - self::BASE);   // the dot in the list goes (1.1.2.80)
			} catch (\Throwable $e) {
				$this->logger->info('Fundus mail: not marked read: ' . $e->getMessage(), ['app' => 'fundus']);
			}
		} finally {
			$c->close();
		}
		$plain = '';
		$html = '';
		foreach ($parts['plain'] as $p) {
			$plain .= ImapClient::decodePart($got[$p['section']] ?? '', $p) . "\n";
		}
		foreach ($parts['html'] as $p) {
			$html .= ImapClient::decodePart($got[$p['section']] ?? '', $p);
		}
		if (trim($plain) === '' && $html !== '') {
			$plain = self::readableText($html);   // HTML only: a text view too (1.1.1.131)
		}
		$env = $m['envelope'];
		$remote = 0;
		return [
			'id' => $fileId,
			'subject' => $env['subject'],
			'from' => $env['from'], 'to' => $env['to'], 'cc' => $env['cc'],
			'date' => $env['date'] ?: $m['internal'],
			'account' => (string)$a['label'],
			'folder' => ImapClient::decodeUtf7((string)$row['folder']),
			'text' => rtrim($plain),
			'html' => $html !== '' ? self::safeHtml($this->pictures($uid, $fileId, $html, $parts['inline'], $remote)) : '',
			'attachments' => $parts['attachments'],
			'images' => $remote,   // pictures from the internet, not loaded yet (1.1.1.125)
			'imagesAuto' => $this->imagesAuto($uid),
			'view' => $this->view($uid),
		];
	}

	// ------------------------------------------------------------------ deleting (1.1.2.23)

	/** Mails may be deleted from the list (personal settings, off at first). */
	public function deleteAllowed(string $uid): bool {
		return $this->config->getUserValue($uid, 'fundus', 'mail_delete', '0') === '1';
	}

	public function setDeleteAllowed(string $uid, bool $on): void {
		if ($this->deleteAllowed($uid) === $on) {
			return;
		}
		$this->config->setUserValue($uid, 'fundus', 'mail_delete', $on ? '1' : '0');
		// the lists carry the setting with each mail: an open app or page rebuilds its list at its
		// next look for changes (1.1.2.25, Jo: only took effect after restarting the app)
		$this->store->markChanged();
	}

	/** Names a trash folder goes by when the server does not mark it (\Trash). */
	private const TRASH_NAMES = ['trash', 'papierkorb', 'deleted items', 'deleted messages', 'deleted',
		'gelöschte elemente', 'gelöschte objekte', 'gelöscht', 'corbeille', 'papelera', 'cestino', 'prullenbak'];

	/** The account's trash folder (raw name), or null. */
	private function trashFolder(ImapClient $c): ?string {
		$folders = $c->folders();
		foreach ($folders as $f) {
			if (in_array('\\trash', $f['flags'], true)) {
				return $f['raw'];
			}
		}
		foreach (self::TRASH_NAMES as $want) {
			foreach ($folders as $f) {
				$parts = $f['delim'] !== '' ? explode($f['delim'], $f['name']) : [$f['name']];
				if (mb_strtolower(trim((string)end($parts)), 'UTF-8') === $want && !in_array('\\noselect', $f['flags'], true)) {
					return $f['raw'];
				}
			}
		}
		return null;
	}

	/**
	 * Deletes one mail (1.1.2.23, Jo): on the mail server it goes into the trash folder, in Fundus it
	 * leaves the index. Never deleted for good: no trash folder, or the mail already in it → refused.
	 * Only the user's own mails, only with the personal setting on.
	 */
	public function trash(string $uid, int $fileId): array {
		$r = $this->trashMany($uid, [$fileId]);
		if (isset($r['failed'][$fileId])) {
			throw $r['error'] ?? new \InvalidArgumentException($r['failed'][$fileId]);
		}
		return ['ok' => true, 'trash' => $r['trash']];
	}

	/**
	 * Several mails (1.3.5.13): the one way for one and for many. One connection per account and one SELECT per folder – a
	 * sign-in for each mail took seconds. until: no new mail after this moment (microtime); the rest is in neither list.
	 * @param list<int> $fileIds
	 * @return array{done: list<int>, failed: array<int, string>, trash: string, error: ?\Throwable}
	 */
	public function trashMany(string $uid, array $fileIds, float $until = 0.0): array {
		$out = ['done' => [], 'failed' => [], 'trash' => '', 'error' => null];
		$by = [];   // account => folder => [file id => uid]
		$accounts = [];
		$allowed = $this->deleteAllowed($uid);
		foreach ($fileIds as $id) {
			try {
				if (!$allowed) {
					throw new \InvalidArgumentException('mail delete off');
				}
				[$row, $a] = $this->mailRow($uid, $id);
				$accounts[(int)$a['id']] = $a;
				$by[(int)$a['id']][(string)$row['folder']][$id] = (int)$row['uid'];
			} catch (\InvalidArgumentException $e) {
				if ($e->getMessage() === 'not found' && count($fileIds) > 1) {
					$out['done'][] = $id;   // gone meanwhile
					continue;
				}
				$out['failed'][$id] = $e->getMessage();
				$out['error'] = $e;
			}
		}
		$gone = [];
		$first = true;
		foreach ($by as $acct => $folders) {
			$c = null;
			$moved = [];
			$open = array_keys(array_replace(...array_values($folders)));
			try {
				$c = $this->connect($accounts[$acct]);
				$trash = $this->trashFolder($c);
				if ($trash === null) {
					throw new \InvalidArgumentException('no trash folder');
				}
				$out['trash'] = ImapClient::decodeUtf7($trash);
				foreach ($folders as $folder => $uids) {
					$folder = (string)$folder;
					if ($trash === $folder) {
						$e = new \InvalidArgumentException('already in trash');
						foreach ($uids as $id => $u) {
							$out['failed'][$id] = $e->getMessage();
							$out['error'] = $e;
						}
						$open = array_diff($open, array_keys($uids));
						continue;
					}
					$c->select($folder);
					foreach ($uids as $id => $u) {
						if (!$first && $until > 0 && microtime(true) > $until) {
							$open = [];
							break 2;
						}
						$first = false;
						if ($c->fetchMeta([$u]) !== []) {
							$c->moveUid($u, $trash);
						} else {
							// gone on the server already: only out of the index – logged, so a mail that stayed in its
							// folder can be traced (1.2.4.46, Jo: deleted right after reading in "Not read")
							$this->logger->warning('Fundus mail: delete found no mail uid ' . $u . ' in its folder, only taken out of the index', ['app' => 'fundus']);
						}
						$moved[] = $id;
						$open = array_diff($open, [$id]);
					}
				}
			} catch (\Throwable $e) {
				foreach ($open as $id) {
					$out['failed'][$id] = $e->getMessage();
				}
				$out['error'] = $e;
			} finally {
				$c?->close();
			}
			$gone = array_merge($gone, $moved);
		}
		if ($gone !== []) {   // out of the index together, whatever accounts they are from
			$this->removeMails(array_map(fn ($id) => $id - self::BASE, $gone));
			$out['done'] = array_merge($out['done'], $gone);
		}
		return $out;
	}


	// ------------------------------------------------------------------ spam (1.1.2.26)

	/** The account's spam folder (raw name as the server knows it), '' = none chosen. */
	public function spamFolder(string $uid, int $acctId): string {
		return $this->config->getUserValue($uid, 'fundus', 'mail_spam_' . $acctId, '');
	}

	private function setSpamFolder(string $uid, int $acctId, string $raw): void {
		$raw = strlen($raw) <= 255 ? $raw : '';
		if ($raw === $this->spamFolder($uid, $acctId)) {
			return;
		}
		if ($raw === '') {
			$this->config->deleteUserValue($uid, 'fundus', 'mail_spam_' . $acctId);
		} else {
			$this->config->setUserValue($uid, 'fundus', 'mail_spam_' . $acctId, $raw);
		}
		$this->store->markChanged();   // the lists offer the swipe to the right anew
	}

	/**
	 * Which of these mails can go to their account's spam folder: one is chosen and the mail is
	 * not in it already. @param int[] $fileIds @return array<int,bool> fileId => true
	 */
	public function spamable(string $uid, array $fileIds): array {
		$rows = array_values(array_filter(array_map(fn ($f) => (int)$f - self::BASE, $fileIds), fn ($r) => $r > 0));
		if ($rows === []) {
			return [];
		}
		$out = [];
		$spam = [];
		foreach (array_chunk($rows, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('m.id', 'b.folder', 'b.acct_id')
				->from('fundus_mail', 'm')
				->innerJoin('m', 'fundus_mail_box', 'b', $qb->expr()->eq('b.id', 'm.box_id'))
				->innerJoin('b', 'fundus_mail_acct', 'a', $qb->expr()->eq('a.id', 'b.acct_id'))
				->where($qb->expr()->in('m.id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->eq('a.user_id', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$acct = (int)$row['acct_id'];
				$spam[$acct] ??= $this->spamFolder($uid, $acct);
				if ($spam[$acct] !== '' && $spam[$acct] !== (string)$row['folder']) {
					$out[self::BASE + (int)$row['id']] = true;
				}
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * Moves one mail into its account's spam folder on the mail server (1.1.2.26, Jo: swipe to the
	 * right); in Fundus it leaves the index (the spam folder's own index takes it, if it is indexed).
	 */
	public function toSpam(string $uid, int $fileId): array {
		[$row, $a] = $this->mailRow($uid, $fileId);
		$spam = $this->spamFolder($uid, (int)$a['id']);
		if ($spam === '') {
			throw new \InvalidArgumentException('no spam folder');
		}
		if ($spam === (string)$row['folder']) {
			throw new \InvalidArgumentException('already in spam');
		}
		$c = $this->connect($a);
		try {
			$c->select((string)$row['folder']);
			if ($c->fetchMeta([(int)$row['uid']]) !== []) {
				$c->moveUid((int)$row['uid'], $spam);
			}
		} finally {
			$c->close();
		}
		$this->removeMails([$fileId - self::BASE]);
		return ['ok' => true, 'spam' => ImapClient::decodeUtf7($spam)];
	}

	// ------------------------------------------------------------------ pictures (1.1.1.125)

	/** Pictures from the internet without asking (personal settings, off at first). */
	public function imagesAuto(string $uid): bool {
		return $this->config->getUserValue($uid, 'fundus', 'mail_images', '0') === '1';
	}

	public function setImagesAuto(string $uid, bool $on): void {
		$this->config->setUserValue($uid, 'fundus', 'mail_images', $on ? '1' : '0');
	}

	/**
	 * Which view a mail opens in (1.1.1.131): 'auto' – HTML, after a search the text with the search
	 * words marked (as before) –, 'html' or 'text'.
	 */
	public function view(string $uid): string {
		$v = $this->config->getUserValue($uid, 'fundus', 'mail_view', 'auto');
		return in_array($v, ['auto', 'html', 'text'], true) ? $v : 'auto';
	}

	public function setView(string $uid, string $v): void {
		if (!in_array($v, ['auto', 'html', 'text'], true)) {
			throw new \InvalidArgumentException('bad view');
		}
		$this->config->setUserValue($uid, 'fundus', 'mail_view', $v);
	}

	/**
	 * The pictures of a mail's HTML: those inside the mail (cid:) shown from the mail server through
	 * Fundus; those from the internet only as data-fx-src / data-fx-bg, fetched through this server
	 * when the user wants them (the sender then learns that the mail was opened, but not the device
	 * or the place). srcset goes: the frame's policy would refuse it anyway.
	 * @param array<string,string> $inline Content-ID => section
	 */
	private function pictures(string $uid, int $fileId, string $html, array $inline, ?int &$remote): string {
		$remote = 0;
		$url = \OCP\Server::get(\OCP\IURLGenerator::class);
		$attr = '/\b(src|background)\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))/i';
		$html = (string)preg_replace('/\ssrcset\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $html);
		return (string)preg_replace_callback('/<(img|table|td|th|tr|body|div)\b[^>]*>/i', function ($tag) use ($attr, $uid, $fileId, $inline, $url, &$remote) {
			return (string)preg_replace_callback($attr, function ($m) use ($uid, $fileId, $inline, $url, &$remote) {
				$name = strtolower($m[1]);
				$v = html_entity_decode($m[3] !== '' ? $m[3] : ($m[4] ?? '') . ($m[5] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
				$v = trim($v);
				if (preg_match('/^cid:(.+)$/i', $v, $c)) {
					$sec = $inline[trim(rawurldecode($c[1]), '<> ')] ?? null;
					if ($sec === null) {
						return $m[0];
					}
					$to = $url->linkToRoute('fundus.api.mailAttachment', ['id' => $fileId, 'part' => $sec, 'inline' => 1]);
					return $name . '="' . htmlspecialchars($to, ENT_QUOTES) . '"';
				}
				if (preg_match('#^(https?:)?//#i', $v)) {
					$v = str_starts_with($v, '//') ? 'https:' . $v : $v;
					$remote++;
					$to = $url->linkToRoute('fundus.api.mailImage', ['u' => $v, 's' => $this->imageSig($uid, $v)]);
					return 'data-fx-' . ($name === 'src' ? 'src' : 'bg') . '="' . htmlspecialchars($to, ENT_QUOTES) . '"';
				}
				return $m[0];
			}, $tag[0]);
		}, $html);
	}

	/** A picture address only this user's own mails led to (no open proxy). */
	private function imageSig(string $uid, string $u): string {
		$key = $this->config->getSystemValueString('secret', '') . 'fundus-mail-image';
		return substr(hash_hmac('sha256', $uid . "\n" . $u, $key), 0, 32);
	}

	/**
	 * A picture from the internet for a mail, fetched by this server (1.1.1.125). Only addresses
	 * signed for this user, only pictures (no SVG), at most 5 MB.
	 * @return array{type:string,data:string}
	 */
	public function remoteImage(string $uid, string $u, string $sig): array {
		if (!hash_equals($this->imageSig($uid, $u), $sig) || !preg_match('#^https?://#i', $u)) {
			throw new \InvalidArgumentException('not allowed');
		}
		$client = \OCP\Server::get(\OCP\Http\Client\IClientService::class)->newClient();
		$resp = $client->get($u, ['timeout' => 15, 'headers' => ['Accept' => 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5',
			'User-Agent' => 'Mozilla/5.0 (Fundus mail pictures)']]);
		$type = strtolower(trim(explode(';', (string)$resp->getHeader('Content-Type'))[0]));
		$data = (string)$resp->getBody();
		if (strlen($data) > 5 * 1024 * 1024) {
			throw new \InvalidArgumentException('too large');
		}
		if (!in_array($type, ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/x-icon', 'image/vnd.microsoft.icon'], true)) {
			// some servers say octet-stream: decided by the content
			$f = new \finfo(FILEINFO_MIME_TYPE);
			$type = (string)$f->buffer($data);
			if (!in_array($type, ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp'], true)) {
				throw new \InvalidArgumentException('not a picture');
			}
		}
		return ['type' => $type, 'data' => $data];
	}

	/**
	 * HTML of a mail for a sandboxed frame without scripts: scripts, frames, forms and event
	 * handlers out, a policy that loads nothing from outside (no tracking pictures), links open
	 * in a new tab. The frame's sandbox does the rest.
	 * The app's mail frame (src/js/collect/02-mail.js) lets Fundus' own listeners run in it only when the
	 * document begins exactly with this charset and policy (default-src 'none') – keep the two in step
	 * (checked by tests/server/mail_html.php).
	 */
	public static function safeHtml(string $html): string {
		$html = preg_replace('/<(script|iframe|object|embed|form|base|meta|link)\b[^>]*>.*?<\/\1\s*>/is', '', $html) ?? '';
		$html = preg_replace('/<(script|iframe|object|embed|form|base|meta|link)\b[^>]*\/?>/is', '', $html) ?? '';
		$html = preg_replace('/\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $html) ?? '';
		$html = preg_replace('/(href|src)\s*=\s*(["\']?)\s*javascript:[^"\'>\s]*\2/i', '$1="#"', $html) ?? '';
		$head = '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: \'self\'; font-src data:">'
			. '<base target="_blank"><style>body{font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;margin:12px;word-wrap:break-word;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>';
		return '<!doctype html><html><head>' . $head . '</head><body>' . $html . '</body></html>';
	}

	// ------------------------------------------------------------------ progress

	/** The progress row "E-mail" (null: nothing to index or all done). */
	public function progress(string $uid): ?array {
		if (!$this->allowed()) {
			return null;
		}
		$done = 0;
		$total = 0;
		foreach ($this->rows($uid) as $a) {
			if ((int)$a['enabled'] !== 1) {
				continue;
			}
			[$d, $t] = $this->counts((int)$a['id']);
			$done += $d;
			$total += $t;
		}
		if ($total > 0 && $done < $total) {
			return ['done' => $done, 'total' => $total];
		}
		return $this->attachmentProgress($uid);
	}

	/** Reading the attachments of mails indexed before (1.2.6.46): the same row, "Reading mail attachments". */
	private function attachmentProgress(?string $uid): ?array {
		if ($this->config->getAppValue('fundus', 'mail_att_done', '') === '1') {
			return null;
		}
		try {
			$last = (int)$this->config->getAppValue('fundus', 'mail_att_last', '0');
			$count = function (bool $done) use ($uid, $last): int {
				$qb = $this->db->getQueryBuilder();
				$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
					->where($qb->expr()->eq('kind', $qb->createNamedParameter(self::KIND)))
					->andWhere($qb->expr()->eq('thumb', $qb->createNamedParameter(self::ATT)));
				if ($uid !== null) {
					$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
				}
				if ($done) {
					$qb->andWhere($qb->expr()->lte('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)));
				}
				$r = $qb->executeQuery();
				$n = (int)$r->fetchOne();
				$r->closeCursor();
				return $n;
			};
			$total = $count(false);
			$done = $count(true);
			return $total > 0 && $done < $total ? ['done' => $done, 'total' => $total, 'att' => true] : null;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/**
	 * Reading the attachments of older mails, for occ fundus:mail (1.2.6.47): done/total of all users or one, 'finished',
	 * and the last error with its time.
	 */
	public function attachmentState(?string $uid): array {
		$p = $this->attachmentProgress($uid);
		return ['finished' => $this->config->getAppValue('fundus', 'mail_att_done', '') === '1', 'done' => $p['done'] ?? 0, 'total' => $p['total'] ?? 0,
			'error' => $this->config->getAppValue('fundus', 'mail_att_error', ''), 'last' => (int)$this->config->getAppValue('fundus', 'mail_att_last', '0')];
	}

	/** All accounts (occ fundus:mail), with their user. */
	public function allAccounts(?string $uid): array {
		return array_map(fn ($a) => $this->publicAccount($a) + ['user' => (string)$a['user_id']], $this->rows($uid));
	}
}
