#!/usr/bin/env node
/*
 * Fundus – checks over all source files in src/ (1.2.4.6, stage 3 of the split).
 *
 *   node tools/code_check.js             reports findings; exit code 1 if there is one that is not
 *                                        in the list of known ones (tests/code_check_known.txt)
 *   node tools/code_check.js --all       lists every finding, known ones too
 *   node tools/code_check.js --known     writes the current findings as the known ones (only after
 *                                        they were reported to Jo – old findings are reported, never
 *                                        silently "repaired")
 *
 * What it looks for:
 *   dup      a name declared twice at the top level of the same delivered script (two parts of
 *            js/app.js, say) – the later one wins without a word
 *   unused   a top-level name of a script that nothing else in that script names
 *   swallow  a comment in the middle of a line that seems to hide code ("x(); // note; y();")
 *   german   a code comment that is not in English (quotes – Jo's words – do not count)
 *   key      a keydown listener on the document or window of the app outside its key register (src/js/app/07-keys.js;
 *            1.3.3.5) – a watcher that takes no key says so on its line: // keys: watches only
 *   mode     a new place in the app that tells one column from two (1.3.3.5, Jo: one door for both). The places there
 *            are stand in tests/two_modes_known.txt; a new one is reported to Jo, then added with --modes
 *
 * Only Node's own modules – no dependencies. A finding is known by file, kind and name or text,
 * not by its line, so moving code does not make it new.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const MODES = path.join(ROOT, 'tests', 'two_modes_known.txt');
const KNOWN = path.join(ROOT, 'tests', 'code_check_known.txt');

/*
 * Splits JavaScript into code and comments. Strings, template literals and regular expression
 * literals count as code but their content is blanked, so that a "//" inside them is not taken
 * for a comment. Returns per line: { code, comments: [{ text, inline }] }.
 */
function scanJs(text) {
	const lines = text.split('\n').map(() => ({ code: '', comments: [] }));
	let ln = 0;
	let i = 0;
	let last = '';   // last significant code character (decides between division and a regex)
	const tmpl = [];   // open ${ … } inside template literals: brace depth at their start
	let depth = 0;
	const put = (s) => { lines[ln].code += s; };
	const regexMayStart = () => last === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /\b(return|typeof|case|do|else|in|of|void|yield|await)$/.test(lines[ln].code.trimEnd());
	while (i < text.length) {
		const c = text[i];
		const n = text[i + 1];
		if (c === '\n') {
			ln++;
			i++;
			continue;
		}
		if (c === '/' && n === '/') {
			const end = text.indexOf('\n', i);
			const body = text.slice(i + 2, end < 0 ? text.length : end);
			lines[ln].comments.push({ text: body, inline: lines[ln].code.trim() !== '' });
			i = end < 0 ? text.length : end;
			continue;
		}
		if (c === '/' && n === '*') {
			const end = text.indexOf('*/', i + 2);
			const body = text.slice(i + 2, end < 0 ? text.length : end);
			const inline = lines[ln].code.trim() !== '';
			body.split('\n').forEach((part, k) => {
				lines[ln + k].comments.push({ text: part, inline: inline && k === 0, block: true });
			});
			ln += body.split('\n').length - 1;
			i = end < 0 ? text.length : end + 2;
			continue;
		}
		if (c === '"' || c === '\'') {
			let j = i + 1;
			while (j < text.length && text[j] !== c && text[j] !== '\n') {
				j += text[j] === '\\' ? 2 : 1;
			}
			put(c + c);
			last = c;
			i = j + 1;
			continue;
		}
		if (c === '`' || (c === '}' && tmpl.length && tmpl[tmpl.length - 1] === depth)) {
			if (c === '}') {
				tmpl.pop();
			}
			let j = i + 1;
			while (j < text.length && text[j] !== '`' && !(text[j] === '$' && text[j + 1] === '{')) {
				if (text[j] === '\n') {
					ln++;
				}
				j += text[j] === '\\' ? 2 : 1;
			}
			put('``');
			last = '`';
			if (text[j] === '$') {
				tmpl.push(depth);
				i = j + 2;
			} else {
				i = j + 1;
			}
			continue;
		}
		if (c === '/' && regexMayStart()) {
			let j = i + 1;
			let cls = false;
			while (j < text.length && text[j] !== '\n' && (cls || text[j] !== '/')) {
				if (text[j] === '\\') {
					j++;
				} else if (text[j] === '[') {
					cls = true;
				} else if (text[j] === ']') {
					cls = false;
				}
				j++;
			}
			j++;
			while (/[a-z]/.test(text[j] || '')) {
				j++;
			}
			put('/r/');
			last = '/';
			i = j;
			continue;
		}
		if (c === '{') {
			depth++;
		} else if (c === '}') {
			depth--;
		}
		put(c);
		if (!/\s/.test(c)) {
			last = c;
		}
		i++;
	}
	return lines;
}

/** Comments of a CSS file, per line. */
function scanCss(text) {
	const lines = text.split('\n').map(() => ({ code: '', comments: [] }));
	let ln = 0;
	let i = 0;
	while (i < text.length) {
		if (text[i] === '\n') {
			ln++;
			i++;
		} else if (text[i] === '/' && text[i + 1] === '*') {
			const end = text.indexOf('*/', i + 2);
			const body = text.slice(i + 2, end < 0 ? text.length : end);
			body.split('\n').forEach((part, k) => lines[ln + k].comments.push({ text: part, block: true }));
			ln += body.split('\n').length - 1;
			i = end < 0 ? text.length : end + 2;
		} else {
			lines[ln].code += text[i];
			i++;
		}
	}
	return lines;
}

// German in a comment: umlauts or common German words – after Jo's quoted words are taken out
const GERMAN = /[äöüÄÖÜß]|\b(und|oder|nicht|wird|werden|wenn|dann|auch|noch|bei|beim|für|mit|ohne|ist|sind|der|die|das|dem|den|des|ein|eine|einen|einem|nur|schon|immer|hier|dort|sonst|weil|damit|soll|muss|kann|nach|vor|über|unter|zum|zur|Datei|Liste|Knopf|Seite)\b/;
function withoutQuotes(s) {
	return s
		.replace(/„[^“]*“/g, '')
		.replace(/"[^"]*"/g, '')
		.replace(/“[^”]*”/g, '')
		.replace(/'[^']*'/g, '')
		.replace(/«[^»]*»/g, '')
		.replace(/\([^)]*Jo[^)]*\)/g, '');
}
// code hidden behind an inline comment: a statement end followed by more code
const SWALLOW = /;\s*(const|let|var|if|for|while|return|function)\b|;\s*[A-Za-z_$][\w$.]*\s*(=[^=]|\()|^\s*\}\s*(else|catch|finally)?\s*[({]?\s*$/;

function* parts(kind) {
	const base = path.join(SRC, kind);
	if (!fs.existsSync(base)) {
		return;
	}
	for (const out of fs.readdirSync(base).sort()) {
		const dir = path.join(base, out);
		if (!fs.statSync(dir).isDirectory()) {
			continue;
		}
		const files = fs.readdirSync(dir).filter((f) => /^\d\d-/.test(f)).sort();
		yield { out, files: files.map((f) => ({ name: kind + '/' + out + '/' + f, text: fs.readFileSync(path.join(dir, f), 'utf8') })) };
	}
}

const modes = new Set(fs.existsSync(MODES) ? fs.readFileSync(MODES, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')) : []);
const seenModes = new Set();
function check() {
	const found = [];
	const add = (file, line, kind, key, what) => found.push({ file, line, kind, key: file.split('/').slice(0, 2).join('/') + ' | ' + kind + ' | ' + key, what });
	for (const { out, files } of parts('js')) {
		// top-level names of this delivered script: one tab in (inside its outer function) or none
		const decl = new Map();
		const scanned = files.map((f) => ({ f, lines: scanJs(f.text) }));
		// the top level: one tab in when the script wraps itself in a function, else the left edge
		const all = scanned.map(({ lines }) => lines.map((l) => l.code).join('\n')).join('\n');
		const top = /^\s*(?:'use strict';\s*)?(?:\(function\b|\(\(\)\s*=>|\(async\b|!function\b)/.test(all) ? '\t' : '';
		for (const { f, lines } of scanned) {
			lines.forEach((l, k) => {
				const m = new RegExp('^' + top + '(?:async\\s+)?(?:function\\s*\\*?\\s*([A-Za-z_$][\\w$]*)|(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=)').exec(l.code);
				if (m && k > 0) {
					const name = m[1] || m[2];
					if (decl.has(name)) {
						const p = decl.get(name);
						add(f.name, k + 1, 'dup', name, '"' + name + '" is declared again (first in ' + p.file + ':' + p.line + ')');
					} else {
						decl.set(name, { file: f.name, line: k + 1 });
					}
				}
				for (const c of l.comments) {
					if (c.inline && !c.block && SWALLOW.test(c.text)) {
						add(f.name, k + 1, 'swallow', c.text.trim().slice(0, 60), 'a comment that seems to hide code: //' + c.text.trim().slice(0, 80));
					}
					const t = withoutQuotes(c.text);
					if (GERMAN.test(t) && !/^@@/.test(c.text.trim())) {
						add(f.name, k + 1, 'german', c.text.trim().slice(0, 60), 'comment not in English: ' + c.text.trim().slice(0, 90));
					}
				}
			});
		}
		if (out === 'app') {
			for (const { f, lines } of scanned) {
				f.text.split('\n').forEach((raw, k) => {
					if (/\b(document|window)\.addEventListener\('key(down|up|press)'/.test(raw) && !/07-keys\.js$/.test(f.name) && !/keys: watches only/.test(raw)) {
						add(f.name, k + 1, 'key', raw.trim().slice(0, 80), 'a key outside the register (07-keys.js KEYS)');
					}
					if (/\bisSplit\(\)|\bsplit\.on\b|'fa-split'/.test(raw.replace(/\/\/.*$/, '')) && lines[k].code.trim()) {
						const line = raw.replace(/\s*\/\/.*$/, '').trim();
						if (!modes.has(line)) {
							add(f.name, k + 1, 'mode', line.slice(0, 120), 'one column and two told apart: ' + line.slice(0, 110));
						}
						seenModes.add(line);
					}
				});
			}
		}
		// one door each (1.3.3.17): soft scrolling (FundusScroll), Nextcloud's folder picker (FundusFolder), tag suggestions
		// (FundusTagSuggest). MiniMark's table of contents and the share sheet's frames are no exceptions – none is known
		for (const { f } of scanned) {
			f.text.split('\n').forEach((raw, k) => {
				const line = raw.replace(/\/\/.*$/, '').trim();
				const own = [['collect/03-list-helpers', /behavior: 'smooth'|Math\.pow\(-2 \*/, 'scrolls softly by itself (use FundusScroll)'],
					['ask/03-folder', /\.filepicker\(/, 'calls Nextcloud\'s folder picker by itself (use FundusFolder)'],
					['-', /\bfr(ame)?\.title = |<iframe[^>]* title=/, 'a frame with a title: the browser shows it as a tooltip over the whole page in it (use aria-label)'],
					// 1.3.5.15: a dialog adds up by itself what the keyboard hides (the app's own: the size log, the pinned viewer and bars, a pinch)
					[/ask\/04-seen|app\/(05-columns|11-text-pdf|16-language-start)|zoom\/|collect\/07-shared/.test(f.name) ? f.name : '-', /visualViewport/, 'sums up the keyboard by itself (use --fx-seen-top/-bottom, js/ask 04-seen.js)'],
					// 1.3.6.30: in a frame such a download is dropped, or the page goes white (rules: js/ask 00-ask.js, SAVING ON THE DEVICE)
					['ask/00-ask', /\.download\s*=(?!=)|\blocation(\.href)?\s*=(?!=).*\/api\/|\blocation\.(assign|replace)\(.*\/api\//, 'saves a file by itself (use FundusSaveUrl, FundusSaveData)'],
					['collect/00-basics', /'fx-props-opt/, 'tag suggestions of its own (use FundusTagSuggest)']];
				own.forEach(([home, re, what]) => {
					if (re.test(line) && !f.name.includes(home) && !/scrollIntoView|binderpick/.test(line + f.name) && !/^\*|^\/\*/.test(line)) {
						add(f.name, k + 1, 'door', line.slice(0, 80), what);
					}
				});
			});
		}
		// what stays over the list is known to FundusRows only (1.3.3.12): nobody else measures the head to place a row
		for (const { f } of scanned) {
			f.text.split('\n').forEach((raw, k, a) => {
				if (/(\.fa-head|\.fundus-head)['"]\)/.test(raw) && /getBoundingClientRect\(\)\.bottom/.test(a.slice(k, k + 6).join(' '))
					&& !/edge: not a row/.test(a.slice(Math.max(0, k - 3), k + 1).join(' '))) {
					add(f.name, k + 1, 'edge', raw.trim().slice(0, 80), 'the list\'s upper edge worked out by itself (use FundusRows.top/show)');
				}
			});
		}
		const code = all;
		for (const [name, p] of decl) {
			const uses = (code.match(new RegExp('(^|[^\\w$.]|\\.\\.\\.)' + name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) || []).length;
			if (uses < 2) {
				add(p.file, p.line, 'unused', name, '"' + name + '" is never used in js/' + out + '.js');
			}
		}
	}
	for (const { files } of parts('css')) {
		for (const f of files) {
			scanCss(f.text).forEach((l, k) => {
				for (const c of l.comments) {
					const t = withoutQuotes(c.text);
					if (GERMAN.test(t) && !/^@@/.test(c.text.trim())) {
						add(f.name, k + 1, 'german', c.text.trim().slice(0, 60), 'comment not in English: ' + c.text.trim().slice(0, 90));
					}
				}
			});
		}
	}
	return found;
}

const found = check();
if (process.argv.includes('--modes')) {
	fs.writeFileSync(MODES, '# Where the app tells one column from two (tools/code_check.js, kind "mode"): layout, movement and the way back only.\n'
		+ '# What a key, a click or a swipe does is the same in both. A new line here only after it was reported to Jo.\n' + [...seenModes].sort().join('\n') + '\n');
	console.log('  ' + seenModes.size + ' places written');
	process.exit(0);
}
const known = new Set(fs.existsSync(KNOWN) ? fs.readFileSync(KNOWN, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')) : []);
if (process.argv.includes('--known')) {
	const head = '# Findings of tools/code_check.js reported to Jo and accepted for now (one per line: script | kind | name or text).\n'
		+ '# A new finding makes the check fail; repair it, or report it and add it here with node tools/code_check.js --known.\n';
	fs.writeFileSync(KNOWN, head + [...new Set(found.map((x) => x.key))].sort().join('\n') + '\n');
	console.log('  ' + found.length + ' findings written as known');
	process.exit(0);
}
const all = process.argv.includes('--all');
const fresh = found.filter((x) => !known.has(x.key));
for (const x of (all ? found : fresh)) {
	console.log('  ' + (known.has(x.key) ? 'known ' : 'NEW   ') + x.kind.padEnd(8) + x.file + ':' + x.line + '  ' + x.what);
}
const by = {};
found.forEach((x) => { by[x.kind] = (by[x.kind] || 0) + 1; });
console.log('  ' + found.length + ' findings (' + Object.entries(by).map(([k, v]) => k + ' ' + v).join(', ') + '), ' + fresh.length + ' new');
process.exit(fresh.length ? 1 : 0);
