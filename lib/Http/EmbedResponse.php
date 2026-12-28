<?php

declare(strict_types=1);

namespace OCA\Fundus\Http;

use OCP\AppFramework\Http\TemplateResponse;

/**
 * The Fundus app as the Fundus page in Nextcloud shows it, in a frame under Nextcloud's own bar (1.3.3.18).
 *
 * WHY A RESPONSE OF ITS OWN: Jo's rule for this rebuild was that the app is the model and is NOT changed for the
 * page. So the app's page (templates/app.php) is rendered exactly as always, and only here two files are put into
 * its head: css/embed.css and js/embed.js. They hold everything that differs inside Nextcloud. Whatever the page
 * needs to be different belongs into those two files, never into the app's own ones as "if embedded …".
 *
 * js/embed.js has to run BEFORE the app's scripts (it answers some of the browser's questions for them), so it
 * goes directly behind <head>, not to its end.
 */
class EmbedResponse extends TemplateResponse {
	private string $head = '';

	/** @param string $head the lines put behind <head> – already safe HTML */
	public function setHead(string $head): self {
		$this->head = $head;
		return $this;
	}

	public function render(): string {
		$html = parent::render();
		return $this->head === '' ? $html : (string)preg_replace_callback('/<head[^>]*>/i', fn (array $m): string => $m[0] . "\n" . $this->head, $html, 1);
	}
}
