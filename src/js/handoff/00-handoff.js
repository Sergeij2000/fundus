//@@ handoff.js – whole of js/handoff.js
/**
 * Fundus – receiving page of the bookmarklet. The page came here as a form (no Nextcloud sign-in
 * needed for that step); its data is kept in this browser's storage for Fundus (IndexedDB – the
 * page itself may be several MB). Nothing is sent anywhere else.
 *
 * Then straight on to Fundus in this tab / window: the collect dialog always opens in the browser.
 */
(function () {
	'use strict';
	const node = document.getElementById('fundus-handoff');
	const target = document.body.dataset.target;
	const go = () => location.replace(target);
	let data = null;

	try {
		data = JSON.parse(node.textContent || 'null');
	} catch (e) {
		data = null;
	}
	if (!data || !window.indexedDB) {
		go();
		return;
	}
	const req = indexedDB.open('fundus', 1);
	req.onupgradeneeded = () => req.result.createObjectStore('handoff');
	req.onerror = go;
	req.onsuccess = () => {
		try {
			const tx = req.result.transaction('handoff', 'readwrite');
			tx.objectStore('handoff').put({ t: Date.now(), d: data }, 'collect');
			tx.oncomplete = go;
			tx.onerror = go;
		} catch (e) {
			go();
		}
	};
}());
