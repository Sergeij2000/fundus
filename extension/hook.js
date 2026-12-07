/*
 * Fundus Chrome extension – runs right before bookmarklet.js on the page (in the extension's own
 * view of the page, not visible to the page's scripts). The bookmarklet then works as in the iPhone
 * shortcut (a function "completion" exists: no window of its own) and, instead of sending its
 * form, hands the fields to the extension.
 */
(function () {
	'use strict';
	window.completion = function () {};
	HTMLFormElement.prototype.submit = function () {
		const data = {};
		this.querySelectorAll('textarea, input').forEach((t) => {
			if (t.name) {
				data[t.name] = t.value;
			}
		});
		data.via = 'extension';
		data.back = '';
		data.ext = chrome.runtime.id;
		data.xv = '__XV__';   // version of the extension's code: Fundus tells when it is outdated
		chrome.runtime.sendMessage({ fundus: data });
	};
})();
