<?php

declare(strict_types=1);

namespace OCA\Fundus\Search;

use OCA\Fundus\AppInfo\Application;
use OCA\Fundus\Service\SearchService;
use OCP\IL10N;
use OCP\IURLGenerator;
use OCP\IUser;
use OCP\Search\IProvider;
use OCP\Search\ISearchQuery;
use OCP\Search\SearchResult;
use OCP\Search\SearchResultEntry;

/** Fundus results in the Nextcloud search bar (magnifier at the top). */
class FundusSearchProvider implements IProvider {

	public function __construct(
		private SearchService $search,
		private IURLGenerator $url,
		private IL10N $l,
	) {
	}

	public function getId(): string {
		return Application::APP_ID;
	}

	public function getName(): string {
		return $this->l->t('Fundus (file contents)');
	}

	public function getOrder(string $route, array $routeParameters): int {
		return str_starts_with($route, Application::APP_ID . '.') ? -1 : 25;
	}

	public function search(IUser $user, ISearchQuery $query): SearchResult {
		$limit = max(1, min(25, $query->getLimit()));
		$offset = (int)($query->getCursor() ?? 0);
		$res = $this->search->search($user->getUID(), [
			'q' => $query->getTerm(),
			'limit' => $limit,
			'offset' => $offset,
		]);
		// Absolute URL: the search bar treats relative values as CSS class names.
		$icon = $this->url->getAbsoluteURL($this->url->imagePath(Application::APP_ID, 'app-dark.svg'));
		$entries = [];
		foreach ($res['hits'] as $h) {
			if (($h['type'] ?? '') === 'mail' && isset($h['mail'])) {
				continue;   // indexed mails (1.1.1.120) open in Fundus only
			}
			$entries[] = new SearchResultEntry(
				'',
				$h['title'] ?? $h['name'],
				$h['snippet'] !== '' ? $h['snippet'] : $h['path'],
				$this->url->linkToRouteAbsolute('files.viewcontroller.showFile', ['fileid' => $h['fileId']]),
				$icon,
			);
		}
		if ($offset + $limit < $res['total']) {
			return SearchResult::paginated($this->getName(), $entries, $offset + $limit);
		}
		return SearchResult::complete($this->getName(), $entries);
	}
}
