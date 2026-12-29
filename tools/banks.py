#!/usr/bin/env python3
"""lib/Data/banks.php: which bank a German bank code (the first 8 digits after "DExx" in an IBAN) and a BIC belong to (1.3.6.18).

Source: the Bundesbank's list of bank codes as the package schwifty (MIT) carries it. Again after some years, not with every version:
    pip download schwifty --no-deps -d /tmp/schw && unzip -qo /tmp/schw/*.whl -d /tmp/schw/x
    python3 tools/banks.py /tmp/schw/x/schwifty/bank_registry/generated_de.json
Names are those a person would use: "Commerzbank vormals Dresdner Bank" is "Commerzbank".
"""
import json, re, sys

BIG = [(r'postbank', 'Postbank'), (r'norisbank', 'norisbank'), (r'comdirect', 'comdirect'), (r'^deutsche bank|^db privat', 'Deutsche Bank'), (r'commerzbank', 'Commerzbank'), (r'hypovereinsbank|^unicredit', 'HypoVereinsbank'),
	(r'^ing[- ]?diba|^ing\b', 'ING'), (r'deutsche kreditbank', 'DKB'), (r'^aareal', 'Aareal Bank'), (r'berliner sparkasse|landesbank berlin', 'Berliner Sparkasse'), (r'^santander', 'Santander'), (r'^targobank', 'Targobank'),
	(r'consors|^bnp paribas.*consors', 'Consorsbank'), (r'^n26', 'N26'), (r'^volkswagen bank', 'Volkswagen Bank'), (r'^frankfurter sparkasse', 'Frankfurter Sparkasse'), (r'1822direkt', '1822direkt'), (r'^dz bank', 'DZ BANK'),
	(r'^kreditanstalt für wiederaufbau|^kfw', 'KfW'), (r'^gls (?:gemeinschafts)?bank|^gls gemeinschafts', 'GLS Bank'), (r'^targo', 'Targobank'), (r'^hamburger sparkasse', 'Hamburger Sparkasse')]

def name(n):
	for p, w in BIG:
		if re.search(p, n, re.I):
			return w
	n = re.sub(r'\s*\((?:gf|i\.?l|alt|zw|gfp|gf p).*$', '', n, flags=re.I)
	n = re.sub(r'\s+-\s*(?:gf|alt|zv|ndl|zweig|gs|g[ -]?stelle|asset).*$', '', n, flags=re.I)
	n = re.sub(r'\s*,?\s+(?:vormals|vorm\.|ehem|ndl|niederlassung|zndl|zweigniederlassung|zwst|fil\.?|filiale|zweigstelle|branch)\b.*$', '', n, flags=re.I)
	n = re.sub(r'\s+(?:eG|AG|GmbH|KGaA|SE|e\.G\.|S\.A\.|plc|AöR|& Co|KG|\(publ\)).*$', '', n)
	return re.sub(r'\s{2,}', ' ', n).strip(' -,')

rows = json.load(open(sys.argv[1], encoding='utf8'))
code, bic = {}, {}
for r in rows:
	n = name(r['name'])
	if not n or re.search(r'bundesbank', n, re.I):
		continue
	if r.get('primary') or r['bank_code'] not in code:
		code[r['bank_code']] = n
	if r.get('bic') and (r.get('primary') or r['bic'][:8] not in bic):
		bic.setdefault(r['bic'][:8], n)
names = sorted(set(code.values()) | set(bic.values()))
at = {n: i for i, n in enumerate(names)}
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
out = ['<?php', '', '/* Made by tools/banks.py out of the Bundesbank\'s list of bank codes (via schwifty, MIT). Not to be changed by hand. */', 'return [',
	"\t'names' => [" + ', '.join(q(n) for n in names) + '],',
	"\t'code' => [" + ', '.join(f"{c} => {at[n]}" for c, n in sorted(code.items())) + '],',
	"\t'bic' => [" + ', '.join(f"{q(b)} => {at[n]}" for b, n in sorted(bic.items())) + '],', '];', '']
import os
os.makedirs('lib/Data', exist_ok=True)
open('lib/Data/banks.php', 'w', encoding='utf8').write('\n'.join(out))
print(len(names), 'banks,', len(code), 'codes,', len(bic), 'BICs')
