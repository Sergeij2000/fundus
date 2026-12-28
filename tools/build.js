#!/usr/bin/env node
/*
 * Fundus – assembles the delivered files from their sources (1.2.4.1).
 *
 *   node tools/build.js          writes js/<name>.js from src/js/<name>/NN-*.js and css/<name>.css
 *                                from src/css/<name>/NN-*.css (1.2.4.5)
 *   node tools/build.js --check  reports whether the delivered files match src/ (exit code 1 if not)
 *
 * NEVER EDIT THE DELIVERED FILES (js/*.js, css/*.css) DIRECTLY – work only in src/, then run this tool.
 * The delivered files stay exactly what Nextcloud and the app load: one file per name, built by
 * putting the parts together in the order of their two-digit numbers. The first line of each part
 * ("//@@ …" or "/*@@ …", for people) is left out. Third-party code (js/pdfjs, js/jspdf) is not built here.
 * Only Node's own modules – no dependencies.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

/*
 * Part names that were given up (renamed or merged). A file of such a name inside src/ is an old
 * copy that came back with an update – it is never put in, the tool stops instead.
 */
const RETIRED = ['js/app/15-language-start.js'];   // 16-… since 1.3.5.13, 15 is the selection

/* Kinds of delivered files: the folder in src/, the folder of the result, the extension and the
 * mark of a part's first line. */
const KINDS = [
	{ src: 'js', out: 'js', ext: '.js', head: '//@@' },
	{ src: 'css', out: 'css', ext: '.css', head: '/*@@' },
];

function parts(dir, kind) {
	const names = fs.readdirSync(dir).filter((n) => n.endsWith(kind.ext)).sort();
	for (const n of names) {
		if (!/^\d\d-[a-z0-9-]+\.[a-z]+$/.test(n)) {
			throw new Error(path.relative(ROOT, path.join(dir, n)) + ': a part is named NN-name' + kind.ext);
		}
		if (RETIRED.includes(path.relative(SRC, path.join(dir, n)))) {
			throw new Error(path.relative(ROOT, path.join(dir, n)) + ': retired name – delete this old copy');
		}
	}
	const nums = names.map((n) => n.slice(0, 2));
	if (new Set(nums).size !== nums.length) {
		throw new Error(path.relative(ROOT, dir) + ': two parts with the same number');
	}
	return names;
}

/** The text of one delivered file, put together from its parts. */
function assemble(dir, kind) {
	let text = '';
	for (const n of parts(dir, kind)) {
		const t = fs.readFileSync(path.join(dir, n), 'utf8');
		const nl = t.indexOf('\n');
		if (!t.startsWith(kind.head) || nl < 0) {
			throw new Error(path.relative(ROOT, path.join(dir, n)) + ': the first line must start with ' + kind.head);
		}
		text += t.slice(nl + 1);
	}
	return text;
}

function run(check) {
	let bad = 0;
	let count = 0;
	for (const kind of KINDS) {
		const base = path.join(SRC, kind.src);
		if (!fs.existsSync(base)) {
			continue;
		}
		const outs = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
		for (const name of outs) {
			const target = path.join(ROOT, kind.out, name + kind.ext);
			const text = assemble(path.join(base, name), kind);
			count++;
			if (check) {
				const now = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
				if (now !== text) {
					bad++;
					console.log('  DIFFERS  ' + path.relative(ROOT, target) + (now === null ? ' (missing)' : ''));
				}
			} else {
				fs.writeFileSync(target, text);
			}
		}
		// a delivered file without sources would be edited directly – not allowed
		for (const f of fs.readdirSync(path.join(ROOT, kind.out))) {
			if (f.endsWith(kind.ext) && !outs.includes(f.slice(0, -kind.ext.length))) {
				bad++;
				console.log('  NO SOURCE  ' + kind.out + '/' + f + ' – it belongs in src/' + kind.src + '/');
			}
		}
	}
	if (check) {
		console.log(bad ? '  ' + bad + ' file(s) do not match src/ – run node tools/build.js' : '  ' + count + ' files match src/');
	} else {
		console.log('  ' + count + ' files built from src/' + (bad ? ', ' + bad + ' problem(s)' : ''));
	}
	return bad;
}

try {
	process.exit(run(process.argv.includes('--check')) ? 1 : 0);
} catch (e) {
	console.error('  ERROR  ' + e.message);
	process.exit(2);
}
