/*
 * Fundus Chrome extension – the small window: sends the page data to Fundus like a filled-in form
 * (as the bookmark button does), then Fundus' collect dialog shows in this window.
 */
'use strict';
chrome.storage.session.get('fundus').then((r) => {
	const data = r && r.fundus;
	chrome.storage.session.remove('fundus');
	if (!data) {
		document.body.textContent = chrome.i18n.getMessage('nothing') || 'Fundus: nothing to collect.';
		return;
	}
	const f = document.createElement('form');
	f.method = 'POST';
	f.action = '__URL__';
	f.acceptCharset = 'UTF-8';
	Object.keys(data).forEach((k) => {
		const t = document.createElement('textarea');
		t.name = k;
		t.value = data[k];
		f.appendChild(t);
	});
	f.style.display = 'none';
	document.body.appendChild(f);
	f.submit();
});
