<?php

declare(strict_types=1);

namespace OCA\Fundus\Service\Imap;

/** An IMAP problem; $kind: connect, login, command, protocol (for the message shown to the user). */
class ImapException extends \RuntimeException {
	public function __construct(public string $kind, string $message) {
		parent::__construct($message);
	}
}
