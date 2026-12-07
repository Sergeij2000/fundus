/*
 * Fundus Chrome extension – the background part. A click on the button, the menu entry "In Fundus
 * erfassen" (right click) or Alt+Shift+F runs Fundus' bookmarklet code on the page (bookmarklet.js,
 * the very same code as the bookmark button, so both collect alike). hook.js before it catches the
 * finished form: the page data come here, and a small window sends them to Fundus (send.html) –
 * the collect dialog always opens in the browser. When Chrome runs in full screen (macOS would make
 * any new window a full-screen one) a tab next to the article instead.
 * When the collect dialog there is done, Fundus asks to close that window / tab (a page may not);
 * a tab hands back to the article.
 */
'use strict';

async function collect(tab) {
	if (!tab || !tab.id || !/^https?:/i.test(tab.url || '')) {
		return;   // Chrome's own pages and the Web Store do not let extensions in
	}
	await chrome.storage.session.set({ article: { tabId: tab.id, windowId: tab.windowId, index: tab.index } });
	try {
		await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['hook.js', 'bookmarklet.js'] });
	} catch (e) {
		// a page that does not allow it: nothing to collect
	}
}

chrome.action.onClicked.addListener(collect);

chrome.runtime.onInstalled.addListener(() => {
	chrome.contextMenus.removeAll(() => {
		chrome.contextMenus.create({ id: 'fundus', title: 'Fundus+', contexts: ['page', 'selection', 'image'] });
	});
});
chrome.contextMenus.onClicked.addListener((info, tab) => collect(tab));

async function deliver(data) {
	// a small window – or, in full screen, a tab next to the article
	await chrome.storage.session.set({ fundus: data });
	const { article } = await chrome.storage.session.get('article');
	let full = false;
	if (article) {
		full = (await chrome.windows.get(article.windowId).catch(() => ({}))).state === 'fullscreen';
	}
	if (full) {
		const t = await chrome.tabs.create({ url: chrome.runtime.getURL('send.html'), windowId: article.windowId, index: article.index + 1, openerTabId: article.tabId });
		await chrome.storage.session.set({ sendTab: t.id });
	} else {
		await chrome.windows.create({ url: chrome.runtime.getURL('send.html'), type: 'popup', width: 560, height: 860, focused: true });
	}
}

// The page data from hook.js
chrome.runtime.onMessage.addListener((msg) => {
	if (msg && msg.fundus) {
		deliver(msg.fundus);
	}
});

// Fundus' collect dialog is done: close its window – or its tab, back to the article
chrome.runtime.onMessageExternal.addListener(async (msg, sender) => {
	if (!msg || !msg.fundusClose || !sender.tab) {
		return;
	}
	const { sendTab, article } = await chrome.storage.session.get(['sendTab', 'article']);
	if (sendTab === sender.tab.id) {
		await chrome.storage.session.remove('sendTab');
		if (article) {
			await chrome.tabs.update(article.tabId, { active: true }).catch(() => {});
		}
		await chrome.tabs.remove(sender.tab.id).catch(() => {});
	} else if (sender.tab.windowId !== undefined) {
		await chrome.windows.remove(sender.tab.windowId).catch(() => {});
	}
});
