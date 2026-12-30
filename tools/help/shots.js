/*
 * The pictures of the help (1.2.7.111): plays the whole way through in an empty test Nextcloud, from the first start
 * to the private area, and takes every picture light and dark. Usage: node shots.js de|en
 * Needs the test Nextcloud of tools/help/README.md at http://127.0.0.1:8090 (user anna, no Fundus data yet),
 * the example files, Dovecot on port 1143 and Fundus' OCR service on 8783. Pictures: /tmp/help-shots/<lang>/.
 */
const { chromium, devices } = require('playwright'); const fs = require('fs'); const cp = require('child_process'); const path = require('path'); const cardDoor = require('../../tests/ui/card_door.js');
const lang = process.argv[2] || 'de'; const only = (process.argv[3] || '').split(',').filter(Boolean);
const U = 'http://127.0.0.1:8090'; const NC = '/tmp/nc/nc'; const DB = '/tmp/nc/data/owncloud.db'; const OUT = '/tmp/help-shots/' + lang + '/';
fs.mkdirSync(OUT, { recursive: true });
const tr = JSON.parse(fs.readFileSync(path.join(__dirname, '../../l10n/de.json'), 'utf8')).translations; const inv = {};
for (const [k, v] of Object.entries(tr)) { if (typeof v === 'string' && !(v in inv)) { inv[v] = k; } }
const T = (s) => { if (lang === 'de') { return s; } if (!(s in inv)) { console.log('  no English for', s); return s; } return inv[s]; };
const occ = (a) => cp.execSync('cd ' + NC + ' && php occ ' + a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
const cron = (n) => { for (let i = 0; i < n; i++) { cp.execSync(`python3 -c "import sqlite3;c=sqlite3.connect('${DB}',timeout=20);c.execute('update oc_jobs set last_run=0,last_checked=0,reserved_at=0 where class like \\'%Fundus%\\'');c.commit()"; cd ${NC}; php -d memory_limit=512M cron.php`, { stdio: 'ignore' }); } };
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LIST = [0, 0, 512, 860];

(async () => {
	const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
	const opts = { viewport: { width: 1280, height: 860 }, locale: lang === 'de' ? 'de-DE' : 'en-GB', timezoneId: 'Europe/Berlin', colorScheme: 'light', deviceScaleFactor: 1.5 };
	let state = null; let p; let ctx; const errs = [];
	const open = async (o) => {
		if (ctx) { state = await ctx.storageState(); await ctx.close(); }
		ctx = await b.newContext(Object.assign({}, opts, state ? { storageState: state } : {}, o || {})); p = await ctx.newPage();
		p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 160))); p.on('response', (r) => { if (r.status() >= 500) { errs.push(r.status() + ' ' + r.url().slice(0, 120)); } });
	};
	const wait = (ms) => p.waitForTimeout(ms);
	const go = async (u, w = 3500) => { await p.goto(U + '/index.php' + u); await wait(w); await p.evaluate(() => document.activeElement && document.activeElement.blur()); };
	/** The group's top just below Nextcloud's bar. */
	const toTop = async (sel) => { await p.evaluate((sel) => { const e = document.querySelector(sel); e.style.scrollMarginTop = '70px'; e.scrollIntoView({ block: 'start' }); }, sel); await wait(400); };
	const listTop = async () => { await p.evaluate(() => { let e = document.querySelector('#fa-results'); while (e) { e.scrollTop = 0; e = e.parentElement; } }); await wait(400); };
	const app = () => go('/apps/fundus/app', 4000);
	const shot = async (n, sel, pad = 0, maxH = 0) => {
		await wait(350);
		for (const m of ['light', 'dark']) {
			// the page arrows fade away after some seconds (1.3.3.3): in the pictures they show
			await p.evaluate(() => { const v = document.getElementById('fa-viewer'); if (v) { v.classList.remove('fa-nav-off'); } });
			await p.emulateMedia({ colorScheme: m }); await wait(750); const s = { path: OUT + n + '-' + m + '.png' };
			if (sel) {
				const r = Array.isArray(sel) ? { x: sel[0], y: sel[1], width: sel[2], height: sel[3] } : await p.locator(sel).first().boundingBox();
				if (!r) { throw new Error('nothing at ' + sel); }
				const vp = p.viewportSize(); const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad);
				s.clip = { x, y, width: Math.min(vp.width - x, r.width + 2 * pad), height: Math.min(vp.height - y - (sel instanceof Array ? 0 : 10), r.height + 2 * pad, maxH || 9999) };
			}
			await p.screenshot(s);
		}
		await p.emulateMedia({ colorScheme: 'light' });
	};
	let bad = false;
	const step = async (n, f) => { if (bad) { bad = false; await app().catch(() => {}); await kind().catch(() => {}); await q('').catch(() => {}); } if (only.length && !only.includes(n)) { return; } try { await f(); console.log('ok', n); } catch (e) { bad = true; console.log('!!', n, e.message.split('\n')[0].slice(0, 200)); await p.screenshot({ path: OUT + 'ERR-' + n + '.png' }).catch(() => {}); } };
	const li = (t) => p.locator('#fa-results li', { hasText: t }).first();
	const away = () => p.mouse.move(700, 850);
	const tap = async (t, w = 3500) => { await li(t).evaluate((x) => x.scrollIntoView({ block: 'center' }), null, { timeout: 6000 }); await wait(500); const r = await li(t).boundingBox(); await p.mouse.click(r.x + Math.min(170, r.width / 2), r.y + 18); await away(); await wait(w); };
	const q = async (t, w = 2200) => { await p.fill('#fa-q', t); await p.keyboard.press('Enter'); await wait(w); };
	const esc = async () => { await p.keyboard.press('Escape'); await wait(700); };
	const pill = (t) => p.locator('button', { hasText: new RegExp('^\\s*' + rx(T(t)) + '\\s*$') }).locator('visible=true').last();
	const btn = (t) => p.locator('button', { hasText: T(t) }).locator('visible=true').first();
	const kind = async (...ts) => { for (let i = 0; i < 8; i++) { const c = p.locator('.fa-body .fa-chip[aria-label*="' + T('Filter entfernen') + '"]').locator('visible=true').first(); if (!(await c.count())) { break; } await c.click(); await wait(900); }
		await p.click('#fa-filter-btn'); await wait(800); await pill('Alle').click(); await wait(300); for (const t of ts) { await pill(t).click(); await wait(400); } await p.click('#fa-filter-done'); await wait(2300); };
	const collect = async (k) => { await p.click('#fa-add'); await wait(1500); await p.locator('#fa-collect button', { hasText: new RegExp('^\\s*' + rx(T(k)) + '\\s*$') }).first().click(); await wait(1200); };
	const ablage = async () => { await p.locator('button', { hasText: T('Ablage') + ' ›' }).first().click(); await away(); await wait(2500); };
	const inBody = (t) => p.locator('.fa-body').getByText(T(t), { exact: true }).locator('visible=true').first();
	const badge = (list) => p.evaluate((list) => {
		document.querySelectorAll('.hx-b').forEach((x) => x.remove());
		for (const [n, x, y] of list) { const d = document.createElement('div'); d.className = 'hx-b'; d.textContent = n; d.style.cssText = `position:fixed;left:${x - 14}px;top:${y - 14}px;width:28px;height:28px;border-radius:50%;background:#d6336c;color:#fff;font:700 16px/28px system-ui,sans-serif;text-align:center;z-index:2147483647;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.4);pointer-events:none`; document.body.appendChild(d); }
	}, list);

	await open(); await p.goto(U + '/index.php/login'); await p.fill('#user', 'anna'); await p.fill('#password', 'Test-Pass-9182'); await p.click('button[type=submit]'); await p.waitForURL((u) => !/login/.test(String(u)), { timeout: 60000 });

	/* ---- setting up ---- */
	if (!only.length || only.includes('setup')) {
		await step('start', async () => { await go('/apps/fundus/', 5000); await shot('setup-start', [27, 52, 1227, 427]); await p.frameLocator('#fundus-frame').locator('#fa-account').click(); await wait(900); await shot('setup-menu', [8, 236, 507, 576]);   /* the app in its frame (1.3.3.18) */ });
		await p.setViewportSize({ width: 1280, height: 1150 });
		await step('template', async () => {
			// an example: the teachers' template for a group (Lehrkräfte must exist: occ group:add)
			await go('/settings/admin/fundus'); await p.click('label[for="fundus-tl-teacher"]'); await wait(900); await p.click('#fundus-tl-w-teacher'); await wait(1200); await p.locator('.fundus-tl-groups label', { hasText: 'Lehrkräfte' }).click(); await wait(1000);
			await shot('setup-templates', [340, 52, 920, 700]); await p.click('#fundus-tl-w-teacher'); await p.selectOption('#fundus-bt-base', 'teacher'); await wait(2000);
			await p.evaluate(() => { const e = document.querySelector('#fundus-bt-edit'); e.style.scrollMarginTop = '34px'; e.scrollIntoView(); }); await shot('setup-template-done', [340, 52, 920, 560]);
			await p.click('#fundus-tl-w-teacher'); await wait(1200); await p.locator('.fundus-tl-groups label', { hasText: 'Lehrkräfte' }).click(); await wait(900); await p.click('label[for="fundus-tl-teacher"]'); await wait(900);
		});
		// the command as each kind of installation gets it – made by the app itself (ServerSetup), with the usual places
		await step('ocrtypes', async () => {
			const php = `require '${path.join(__dirname, '../../lib/Service/ServerSetup.php')}'; foreach ([
				'snap' => ['app' => '/var/snap/nextcloud/current/nextcloud/extra-apps/fundus', 'nc' => '/snap/nextcloud/current/htdocs', 'user' => 'root', 'docker' => '', 'gateway' => ''],
				'docker' => ['app' => '/var/www/html/custom_apps/fundus', 'nc' => '/var/www/html', 'user' => 'www-data', 'docker' => 'nextcloud-aio-nextcloud', 'gateway' => '172.19.0.1']] as $k => $e) { $r[$k] = OCA\\Fundus\\Service\\ServerSetup::command($e); } echo json_encode($r);`;
			const cmds = JSON.parse(cp.execFileSync('php', ['-r', php]).toString()); await go('/settings/admin/fundus');
			for (const [k, c] of Object.entries(cmds)) { await p.evaluate((c) => { document.querySelector('#fundus-setup-cmd').textContent = c; document.querySelector('.fundus-setup-cmd').scrollIntoView({ block: 'center' }); }, c); await away(); await shot('setup-ocr-' + k, '.fundus-setup-cmd', 6); }
		});
		await step('ocr', async () => {
			await p.evaluate(() => document.querySelector('#fundus-g-collect').scrollIntoView({ block: 'center' }));
			// loaded anew: the step before leaves the Docker command standing (1.3.4.0: it was in the picture of the regular one)
			await go('/settings/admin/fundus'); await p.evaluate(() => document.querySelector('#fundus-g-collect').scrollIntoView({ block: 'center' }));
			await p.evaluate((nc) => { const c = document.querySelector('#fundus-setup-cmd'); c.textContent = c.textContent.split(nc).join('/var/www/nextcloud').replace(/sudo -u \S+/, 'sudo -u www-data'); if (/docker/.test(c.textContent)) { throw new Error('setup-ocr: not the regular command'); } }, NC);
			await shot('setup-ocr', '#fundus-g-collect', 10);
			occ('config:app:set fundus ocr_url --value http://127.0.0.1:8783'); occ('config:app:set fundus ocr_key --value ' + fs.readFileSync('/etc/fundus-ocr/key', 'utf8').trim());
			await go('/settings/admin/fundus'); await p.evaluate(() => { document.querySelector('#fundus-ocr-on').click(); }); await wait(1200); await p.evaluate(() => { document.querySelector('#fundus-mail').click(); }); await wait(1200);
			await go('/settings/admin/fundus'); await p.evaluate(() => document.querySelector('#fundus-g-collect').scrollIntoView({ block: 'center' })); await shot('setup-ocr-on', '#fundus-g-collect', 10);
		});
		await p.setViewportSize({ width: 1280, height: 1000 });
		// the hint above the list (1.3.1.6) – only while there never were binders and everything is read
		await step('offer', async () => { await app(); await listTop(); await p.waitForSelector('#fa-offer:not([hidden])', { timeout: 60000 }); /* no hint, no picture (1.3.4.0) */ await away(); await shot('setup-offer', [0, 0, 512, 233]); });
		await step('mail', async () => {
			await go('/settings/user/fundus'); await p.fill('#fundus-my-folders', '/Scans'); await p.press('#fundus-my-folders', 'Tab'); await wait(1200);
			await p.click('#fundus-mail-add'); await wait(900); await p.locator('#fundus-mail-add, #fundus-mail-label').first().scrollIntoViewIfNeeded();
			await p.fill('#fundus-mail-label', lang === 'de' ? 'Privat' : 'Private'); await p.fill('#fundus-mail-host', 'imap.example.com'); await p.fill('#fundus-mail-user', 'anna@example.com'); await p.evaluate(() => document.activeElement.blur());
			await p.setViewportSize({ width: 1280, height: 1400 }); await toTop('#fundus-mail'); await shot('setup-mail', '#fundus-mail', 14);
			await p.fill('#fundus-mail-host', '127.0.0.1'); await p.selectOption('#fundus-mail-security', 'none'); await p.fill('#fundus-mail-port', '1143'); await p.fill('#fundus-mail-user', 'anna'); await p.fill('#fundus-mail-pass', 'mail-test'); await p.click('#fundus-mail-test'); await wait(3000); await p.click('#fundus-mail-save'); await wait(2500);
			await p.evaluate(() => { const d = document.querySelector('#fundus-mail-delete'); if (d && !d.checked) { d.click(); } }); await wait(1200);
			await toTop('#fundus-g-collect'); await shot('setup-my-ocr', '#fundus-g-collect', 10, 330); await p.setViewportSize({ width: 1280, height: 1000 });
		});
		await step('clips', async () => {
			const page = (t, body) => `<html><head><title>${t}</title></head><body><article><h1>${t}</h1>${body}</article></body></html>`;
			await app();
			for (const c of [
				{ kind: 'page', title: 'Zwiebelkuchen vom Blech', url: 'https://kochbuch.example/zwiebelkuchen', folder: '/Fundus/Rezepte', tags: 'Backen, Herbst', html: page('Zwiebelkuchen vom Blech', '<p>Ein Klassiker für den Herbst, der auch am nächsten Tag noch schmeckt.</p><h2>Zutaten</h2><ul><li>500 g Hefeteig</li><li>1 kg Zwiebeln</li><li>200 g Speck</li><li>3 Eier</li><li>200 g saure Sahne</li></ul><h2>Zubereitung</h2><p>Die Zwiebeln in Ringe schneiden und in Butter glasig dünsten. Eier und saure Sahne verrühren, mit Salz, Pfeffer und Kümmel würzen.</p><p>Den Teig auf dem Blech ausrollen, Zwiebeln und Speck darauf verteilen, die Eiersahne darübergießen und 40 Minuten bei 200 Grad backen.</p>') },
				{ kind: 'page', title: 'Zehn Wanderungen im Harz', url: 'https://reisemagazin.example/harz', folder: '/Fundus/Reisen', tags: 'Wandern, Harz', html: page('Zehn Wanderungen im Harz', '<p>Vom kurzen Spaziergang bis zur Tagestour: Diese Wege lohnen sich im Herbst besonders.</p><h2>1. Rund um den Stausee</h2><p>Die Strecke ist acht Kilometer lang und fast eben. Unterwegs gibt es zwei Aussichtspunkte.</p><h2>2. Zum Aussichtsturm</h2><p>Der Aufstieg dauert eineinhalb Stunden. Oben reicht der Blick bei klarem Wetter über das ganze Gebirge.</p>') },
			]) {
				const r = await p.evaluate(async (c) => { const t = document.head.dataset.requesttoken || (window.OC && window.OC.requestToken); return (await fetch('/index.php/apps/fundus/api/collect', { method: 'POST', headers: { 'Content-Type': 'application/json', requesttoken: t, 'OCS-APIRequest': 'true' }, body: JSON.stringify(c) })).status; }, c);
				if (r !== 200) { throw new Error('clip ' + r); }
			}
			const left = () => Number(cp.execSync(`python3 -c "import sqlite3;c=sqlite3.connect('${DB}',timeout=20);print(c.execute('select count(*) from oc_fundus_ocr where state in (0,5)').fetchone()[0] + (0 if c.execute('select count(*) from oc_fundus_ocr').fetchone()[0] else 1))"`).toString());
			cron(3); for (let i = 0; i < 20 && left() > 0; i++) { cp.execSync('sleep 6'); cron(1); } cron(2); console.log('  scans still waiting:', left());
			cp.execSync(`python3 -c "
import sqlite3,time
c=sqlite3.connect('${DB}',timeout=20); t=int(time.time())-86400*320
c.execute('update oc_fundus_docs set mtime=? where mimetype=?',(t,'httpd/unix-directory')); c.commit()"`);
		});
		await step('proposal', async () => {
			await go('/settings/user/fundus'); await p.click('#fundus-bd-propose'); await wait(4500); await p.evaluate(() => { document.querySelector('.fundus-bd-top').scrollIntoView(); }); await wait(400); await shot('setup-proposal', [340, 52, 920, 587]);
			// the other template, with an address of its own; then back
			await p.selectOption('#fundus-bd-base', 'company'); await p.waitForSelector('#fundus-bd-own'); await wait(2500); await p.fill('#fundus-bd-own', 'info@beispiel-firma.de'); await p.press('#fundus-bd-own', 'Tab'); await wait(4000); await p.evaluate(() => { document.activeElement.blur(); document.querySelector('.fundus-bd-top').scrollIntoView(); }); await shot('setup-proposal-company', [340, 52, 920, 420]);
			await p.fill('#fundus-bd-own', ''); await p.press('#fundus-bd-own', 'Tab'); await wait(4000); await p.selectOption('#fundus-bd-base', 'private'); await wait(4000);
			const take = p.locator('#fundus-bd-proposal button', { hasText: /übernehmen|Take over/ }).first(); await take.evaluate((x) => x.scrollIntoView({ block: 'center' })); await wait(500); const r = await take.boundingBox(); await shot('setup-proposal-take', [340, r.y - 190, 920, 250]);
			await take.click(); await wait(4000); await go('/settings/user/fundus'); await shot('setup-filing-done', '#fundus-g-filing', 10, 700);
			await p.setViewportSize({ width: 1280, height: 1150 }); await go('/settings/admin/fundus'); await toTop('#fundus-g-service'); await shot('setup-services', '#fundus-g-service', 10);
		});
		await step('private', async () => {
			await p.setViewportSize({ width: 1280, height: 860 });
			for (const m of ['light', 'dark']) { await p.emulateMedia({ colorScheme: m }); await go('/settings/user/fundus'); await p.evaluate(() => document.querySelector('#fundus-g-private').scrollIntoView({ block: 'center' })); await p.click('#fundus-pv-pin'); await wait(900); await p.screenshot({ path: OUT + 'setup-private-' + m + '.png', clip: { x: 317, y: 133, width: 947, height: 667 } }); }
			for (let i = 0; i < 2; i++) { await p.keyboard.type('birke7'); await p.keyboard.press('Enter'); await wait(1200); } await wait(1200);
			await p.emulateMedia({ colorScheme: 'light' }); const f = p.locator('#fundus-g-private input[type=text]').first(); await f.fill(lang === 'de' ? '/Gesundheit; /Privat' : '/Health; /Private'); await f.press('Tab'); await wait(2000); await p.evaluate(() => { document.activeElement.blur(); document.querySelector('#fundus-g-private').scrollIntoView({ block: 'center' }); }); await away(); await shot('private-settings', '#fundus-g-private', 10);
			await p.click('#fundus-pv-lock'); await wait(1500);
		});
	}

	/* ---- the app ---- */
	await p.setViewportSize({ width: 1280, height: 860 }); await app(); await kind(); await q('');
	await step('overview', async () => {
		await tap('Wanderung im Herbst', 5000); await listTop(); const ar = await p.locator('#fa-totop').boundingBox(); const c = async (s, dx = .5, dy = .5) => { const r = await (typeof s === 'string' ? p.locator(s).locator('visible=true').first() : s).boundingBox(); return [r.x + r.width * dx, r.y + r.height * dy]; };
		const f = await c('#fa-filter-btn'), g = await c('#fa-account'), a = await c(p.locator('button', { hasText: T('Ablage') + ' ›' }), .5, 1), plus = await p.locator('#fa-add').boundingBox(), v = await c('#fa-viewer-find', 0, .5);
		await badge([[1, ...(await c('#fa-q', .75))], [2, f[0] - 20, f[1] - 14], [3, g[0] + 15, g[1] - 13], [4, a[0], a[1] + 8], [5, ...(await c(p.locator('#fa-results li').nth(2), .62, .8))], [6, ar.x - 10, ar.y + ar.height / 2 + 44], [7, plus.x, plus.y + 6], [8, v[0] - 12, v[1]], [9, 860, 640]]); await shot('overview'); await badge([]);
	});
	await step('search', async () => { await q('rechnung'); await tap('77120', 4000); await listTop(); await shot('search'); await q('?'); await shot('search-table', [0, 0, 512, 613]); });
	await step('card', async () => { await q('neumann'); const r = await li('2026-0318').boundingBox(); await badge([[1, r.x + 14, r.y + 12], [2, r.x + 48, r.y + 74], [3, r.x + 392, r.y + 21], [4, r.x + 446, r.y + 48], [5, r.x + 446, r.y + 100]]); await shot('card', [r.x - 10, r.y - 10, r.width + 20, r.height + 20]); await badge([]);
		await p.mouse.move(r.x + r.width - 40, r.y + r.height / 2, { steps: 5 }); await wait(600); const a = await li('2026-0318').locator('.fx-acts').boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 4 }); await wait(900); await shot('card-buttons', [0, 0, 512, 373]); await away(); });
	await step('select', async () => { await app(); await q(''); await kind(); await q('rechnung'); await listTop(); for (let i = 0; i < 3; i++) { await p.locator('#fa-results > li .fa-hit').nth(i).click({ button: i ? 'left' : 'right', position: { x: 300, y: 20 } }); await wait(400); } await away(); await shot('select', LIST);
		await p.click('.fa-pick-props'); await wait(3500); const r = await p.locator('.fx-pm .fx-pd-panel').boundingBox(); await shot('select-props', [Math.max(0, r.x - 20), Math.max(0, r.y - 20), r.width + 40, Math.min(r.height + 40, 860 - Math.max(0, r.y - 20))]); await esc(); await p.keyboard.press('Escape'); await wait(500); await q(''); });
	await step('delete', async () => { await q('einkauf'); const r = await li('Einkauf').boundingBox(); await p.mouse.move(r.x + r.width - 40, r.y + r.height / 2, { steps: 5 }); await wait(600); await li('Einkauf').locator('.fx-act-trash').click(); await wait(700); await shot('delete', [0, 0, 512, 260]); await esc(); await away(); });
	await step('filter', async () => {
		await q(''); await p.click('#fa-filter-btn'); await wait(1000); await shot('filter', LIST); await pill('PDF').click(); await wait(400); await pill('PDF').click(); await away(); await wait(600); await shot('filter-off', [0, 250, 512, 230]); await pill('Alle').click(); await wait(400);
		await pill('E-Mail').click(); await wait(500); await p.locator('button', { hasText: T('Zeitraum') }).locator('visible=true').first().click(); await wait(700); await shot('filter-time', [0, 248, 512, lang === 'de' ? 370 : 334]);
		await p.click('#fa-filter-done'); await wait(2300); await shot('filter-pills', [0, 0, 512, 413]); await tap('Ihre Bestellung', 4500); await shot('mail');
		await p.click('#fa-filter-btn'); await wait(800); await pill('Alle').click(); await p.click('#fa-filter-saveas'); await wait(900); await shot('filter-save', [253, 540, 780, 320]); await esc(); await esc(); await app(); await kind();
	});
	await step('photo', async () => { await tap('Bergsee.jpg', 3500); await listTop(); await p.click('#fa-viewer-info'); await wait(1500); await shot('photo'); await p.click('#fa-viewer-info'); });
	await step('pdf', async () => { await q('flusensieb'); await tap('WM 700', 4500); await shot('pdf'); });
	await step('code', async () => { await q('celsius'); await tap('temperatur', 5000); await shot('code'); });
	await step('edit', async () => { await q(''); await tap('Wanderung im Herbst', 4500); await p.click('#fa-viewer-edit'); await wait(3500); await listTop(); await shot('note-edit'); await p.click('#fa-viewer-edit').catch(() => {}); await wait(1500); await app(); });
	await step('ocr2', async () => { await q('heizung kluge'); await tap('Scan_0001', 4000); await p.click('#fa-viewer-ocrbtn'); await wait(1800); await shot('ocr'); await q(''); });
	await step('props', async () => { await tap('2026-0318', 3500); await listTop(); await p.click('#fa-viewer-props'); await wait(2500); await shot('properties', [347, 110, 587, 640]); await esc(); await p.click('#fa-viewer-share'); await wait(1500); await shot('share', [252, 370, 773, 490]); await esc(); });
	// filing by example (1.3.6.7): five papers of its own, gone again afterwards
	await step('place', async () => {
		await go('/settings/user'); const tok = await p.evaluate(() => OC.requestToken); const E = lang !== 'de';
		const dir = E ? 'Service charges' : 'Nebenkosten'; const pdfOf = (y) => [E ? 'Maple Property Management' : 'Hausverwaltung Ahorn', (E ? 'Letter of 14.05.' : 'Schreiben vom 14.05.') + (y + 1), E ? 'Service charge statement' : 'Nebenkostenabrechnung', E ? 'Property: Maple Lane 7' : 'Objekt: Ahornweg 7', (E ? 'Period 01.01.' : 'Abrechnungszeitraum 01.01.') + y + (E ? ' to 31.12.' : ' bis 31.12.') + y, E ? 'Your balance: 84.20 EUR' : 'Dein Guthaben: 84,20 EUR'];
		const make = (lines, file) => cp.execFileSync('python3', ['-c', 'import sys\nfrom reportlab.pdfgen import canvas\nc=canvas.Canvas(sys.argv[1]); c.setTitle(sys.argv[4]); c.setAuthor(sys.argv[2]); c.setSubject("")\ny=760\nfor i,l in enumerate(sys.argv[2:]):\n  c.setFont("Helvetica",20 if i in (0,2) else 14); c.drawString(70,y,l); y-=44\nc.save()', file, ...lines]);
		const dav = (m, x, body) => p.evaluate(async ([m1, x1, b64, k]) => { await fetch('/remote.php/dav/files/anna/' + x1.split('/').map(encodeURIComponent).join('/'), { method: m1, headers: { requesttoken: k }, body: b64 ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) : undefined }); }, [m, x, body || '', tok]);
		const post = (o) => p.evaluate(async ([o1, k]) => (await fetch('/index.php/apps/fundus/api/binders', { method: 'POST', headers: { requesttoken: k, 'Content-Type': 'application/json' }, body: JSON.stringify(o1) })).json(), [o, tok]);
		await dav('MKCOL', dir); for (const y of [2022, 2023, 2024, 2025]) { make(pdfOf(y), '/tmp/shot.pdf'); await dav('PUT', dir + '/' + (E ? 'Statement ' : 'Abrechnung ') + y + '.pdf', fs.readFileSync('/tmp/shot.pdf').toString('base64')); }
		occ('fundus:index'); const top = (await post({ op: 'add', parent: 0, name: E ? 'Properties' : 'Immobilien' })).id; const house = E ? 'Maple Lane 7' : 'Ahornweg 7'; await post({ op: 'add', parent: (await post({ op: 'add', parent: top, name: house })).id, name: dir });
		const row = (t) => p.locator('.fx-place-row:visible', { hasText: t }).last().click(); const but = (t) => p.locator('.fx-place button:visible', { hasText: T(t) }).last().click();
		try {
			await app(); await p.click('.fx-abl-tag'); await wait(1500); await p.click('.fx-abl-inbox'); await wait(2000); await p.click('.fx-abl-stacks'); await wait(2500); await shot('place-stacks', '.fx-place-wide'); await esc(); await app();
			await q(E ? 'Statement 2025' : 'Abrechnung 2025'); await tap('2025', 4500); await cardDoor(p, 0); await wait(1500); await row(E ? 'Properties' : 'Immobilien'); await row(house); await row(dir); await but('Hier ablegen'); await p.waitForSelector('.fx-place-to'); await wait(900); await shot('place-done', [0, 0, 960, 520]);
			await but('Nach Jahren ordnen …'); await wait(900); await p.locator('.fx-place-word', { hasText: '01.01.2025' }).click(); await wait(1500); await shot('place-mark', [0, 0, 960, 520]); await but('Zurück'); await but('Rückgängig'); await wait(1200); await esc();
		} finally { await dav('DELETE', dir); await post({ op: 'del', id: top }); occ('fundus:index'); }
	});
	// the order inside a binder (1.3.6.14): words tapped in a letter, and the rules on the settings page
	await step('order', async () => {
		await go('/settings/user'); const tok = await p.evaluate(() => OC.requestToken); const E = lang !== 'de'; const dir = E ? 'Letters' : 'Arztbriefe'; const top = E ? 'Health' : 'Gesundheit';
		const make = (lines, file) => cp.execFileSync('python3', ['-c', 'import sys\nfrom reportlab.pdfgen import canvas\nc=canvas.Canvas(sys.argv[1]); c.setTitle(sys.argv[-2]); y=780\nfor l in sys.argv[2:]:\n  c.setFont("Helvetica",14); c.drawString(70,y,l); y-=26\nc.save()', file, ...lines]);
		const dav = (m, x, body) => p.evaluate(async ([m1, x1, b64, k]) => { await fetch('/remote.php/dav/files/anna/' + x1.split('/').map(encodeURIComponent).join('/'), { method: m1, headers: { requesttoken: k }, body: b64 ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) : undefined }); }, [m, x, body || '', tok]);
		const post = (o) => p.evaluate(async ([o1, k]) => (await fetch('/index.php/apps/fundus/api/binders', { method: 'POST', headers: { requesttoken: k, 'Content-Type': 'application/json' }, body: JSON.stringify(o1) })).json(), [o, tok]);
		const L = E ? [['Lab report', '14.03.2026'], ['Prescription', '02.02.2026'], ['Lab report', '10.09.2025'], ['Invoice', '20.01.2026'], ['Invoice', '11.11.2025']] : [['Laborbericht', '14.03.2026'], ['Rezept', '02.02.2026'], ['Laborbericht', '10.09.2025'], ['Rechnung', '20.01.2026'], ['Rechnung', '11.11.2025']];
		await dav('MKCOL', dir); for (const [i, [what, day]] of L.entries()) { make([i < 3 ? 'Praxis Dr. Muster' : (E ? 'Dentist Sample' : 'Zahnarztpraxis Probe'), 'Lindenweg 3', '', i < 3 ? 'Anna Beispiel' : 'Jonas Beispiel', 'Ahornweg 7', '12345 Musterstadt', '', (E ? 'Date: ' : 'Datum: ') + day, what, (E ? 'Patient no. ' : 'Patienten-Nr. ') + '4711-0' + i], '/tmp/shot.pdf'); await dav('PUT', dir + '/' + (E ? 'Letter ' : 'Brief ') + (i + 1) + '.pdf', fs.readFileSync('/tmp/shot.pdf').toString('base64')); }
		occ('fundus:index'); const id = (await post({ op: 'add', parent: 0, name: top })).id; await post({ op: 'set', id, rules: { folders: ['/' + dir] } });
		const P = '.fx-place '; const chip = async (t) => { await p.locator(P + '.fx-ord-chip', { hasText: T(t) }).first().click(); await wait(1600); }; const word = async (t) => { await p.locator(P + '.fx-place-word', { hasText: t }).first().click(); await wait(1200); };
		try {
			await app(); await q(E ? 'Letter 1' : 'Brief 1'); await tap(E ? 'Letter 1' : 'Brief 1', 4500); await cardDoor(p, (E ? 'Letter 1' : 'Brief 1') + '.pdf'); await p.waitForSelector(P + '.fx-place-page'); await wait(1500);
			for (const x of await p.$$(P + '.fx-place-markx')) { await p.locator(P + '.fx-place-markx').first().click(); await wait(300); }
			await word('Anna'); await chip('Ja'); if (await p.$(P + '.fx-ord-name1')) { await p.locator(P + '.fx-ord-name1').first().click(); await wait(900); }
			await word('Muster'); await shot('place-ask', [0, 0, 960, 640]); await chip('Arzt'); await word('14.03.2026'); await wait(1500); await shot('place-order', [0, 0, 960, 680]);
			await p.locator(P + 'button:visible', { hasText: T('Anwenden') }).last().click(); await p.waitForSelector(P + '.fx-place-to'); await wait(900); await esc();
			// two lines, one of them with "and" (1.3.6.38)
			await post({ op: 'set', id, rules: Object.assign({}, (await p.evaluate(async (k) => (await fetch('/index.php/apps/fundus/api/binders', { headers: { requesttoken: k } })).json(), tok)).nodes.find((x) => x.id === id).rules, { folders: [], lines: [[['to', 'Beispiel, Anna'], ['word', E ? 'Lab report' : 'Laborbericht']], [['to', 'Beispiel, Jonas']], [['folder', '/' + dir]]] }) });
			await go('/settings/user/fundus', 2500); await p.waitForSelector('.fundus-bd-name'); const n = await p.$$eval('#fundus-bd-tree .fundus-bd-name', (l, t) => l.findIndex((x) => x.value === t), top);
			await p.locator('#fundus-bd-tree .fundus-bd-line').nth(n).locator('.fundus-bd-fold').click(); await wait(3000); await p.locator('#fundus-bd-tree .fundus-bd-line').nth(n).evaluate((e) => e.scrollIntoView({ block: 'start' })); await wait(500); await shot('binder-rules', '#fundus-bd-tree .fundus-bd-rules');
		} finally { await dav('DELETE', dir); await post({ op: 'del', id }); occ('fundus:index'); await app(); }
	});
	await step('ablage', async () => { await ablage(); await shot('filing'); await inBody('3 Wohnen & Alltag').click(); await away(); await wait(2800); await shot('filing-in'); await app(); });
	await step('collect', async () => {
		await collect('Notiz'); await wait(1500); await p.frameLocator('#fa-collect iframe').locator('[contenteditable=true]:visible').first().click(); await p.keyboard.type(lang === 'de' ? 'Geschenkideen für Jonas' : 'Gift ideas for Jonas'); await p.keyboard.press('Enter'); await p.keyboard.type(lang === 'de' ? 'Wanderkarte vom Harz, Thermoskanne, Fernglas' : 'Hiking map, thermos flask, binoculars'); await wait(500); await shot('collect-note', [261, 0, 759, 860]);
		await app(); await collect('Vereinfachte Seite'); await shot('collect-page', [261, 0, 759, 860]); await app(); await collect('Dokument'); await shot('collect-document', [261, 67, 759, 793]); await app(); await collect('Ordner einordnen'); await shot('collect-folder', [261, 133, 759, 727]); await app();
	});
	await step('settings', async () => { await p.click('#fa-account'); await wait(1200); await shot('settings', LIST); await p.click('#fa-bm-open'); await wait(1500); await shot('plus', [247, 107, 787, 753]); await app(); });
	await step('music', async () => {
		await kind('Musik & Audio'); await away(); await shot('music-artist', LIST); await p.locator('#fa-results').getByText('Die Nachtlichter · Stadt am Fluss').first().click(); await wait(3000); await p.locator('#fa-results').getByText('Leuchtreklame').first().click(); await wait(3500);
		const pl = p.locator(`[aria-label="${T('Abspielen')}"], [title="${T('Abspielen')}"]`).locator('visible=true').first(); if (await pl.count()) { await pl.click(); } await wait(2500); await away(); await shot('music-player');
		await p.locator('.fa-head button').first().click(); await wait(2000); await kind('Neueste zuerst'); await tap('Wanderung im Herbst', 4000); await listTop(); await shot('music-bar');
	});
	await step('private2', async () => { await app(); await kind(); await q('tagebuch'); await p.click('#fa-filter-btn'); await wait(900); await shot('private-filter', [0, 0, 512, 507]); await p.locator('.fa-privkind').first().click(); await wait(1200); await shot('private-ask', [480, 293, 307, 253]);
		// the window takes its colours when it opens – open it once more in the dark look
		await esc(); await p.emulateMedia({ colorScheme: 'dark' }); if (!(await p.locator('.fa-privkind').first().isVisible())) { await p.click('#fa-filter-btn'); await wait(900); } await p.locator('.fa-privkind').first().click(); await wait(1200); await p.screenshot({ path: OUT + 'private-ask-dark.png', clip: { x: 480, y: 293, width: 307, height: 253 } }); await p.emulateMedia({ colorScheme: 'light' });
		await p.keyboard.type('birke7'); await p.keyboard.press('Enter'); await wait(3000); if (await p.locator('#fa-filter-done').isVisible()) { await p.click('#fa-filter-done'); } await wait(2300); await shot('private-open', [0, 0, 512, 240]);
		await p.locator('.fa-chip-priv button, .fa-chip-priv').first().click(); await wait(1200); await q(''); });
	await step('phone', async () => {
		await open(Object.assign({}, devices['iPhone 13'], { defaultBrowserType: undefined })); await app(); const cdp = await ctx.newCDPSession(p); const T0 = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
		const swipe = async (t, dx, n) => { await li(t).scrollIntoViewIfNeeded(); await wait(400); const r = await li(t).boundingBox(); const y = r.y + r.height / 2; const x0 = dx < 0 ? 330 : 90; await T0('touchStart', [{ x: x0, y }]); for (let i = 1; i <= 12; i++) { await T0('touchMove', [{ x: x0 + dx * i / 12, y }]); await wait(25); } await T0('touchEnd', []); await wait(700); const s = await li(t).boundingBox(); await shot(n, [0, Math.max(0, Math.min(230, s.y - 160)), 390, 430]); };
		await swipe('2026-0318', -130, 'phone-delete'); await app(); await swipe('SIE HABEN', 130, 'phone-spam');
	});
	console.log([...new Set(errs)].join('\n')); await b.close();
})();
