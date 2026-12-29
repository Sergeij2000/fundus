#!/usr/bin/env python3
"""Which bank a bank code (in an IBAN) and a BIC belong to: lib/Data/banks.php for Germany (1.3.6.18), lib/Data/banks/xx.php for the other countries,
lib/Data/iban.php how the IBAN of each country is made up (1.3.6.19).

Source: the national banks' lists and the IBAN register as the package schwifty (MIT) carries them. Again after some years, not with every version:
    pip download schwifty --no-deps -d /tmp/schw && unzip -qo /tmp/schw/*.whl -d /tmp/schw/x
    python3 tools/banks.py /tmp/schw/x/schwifty
Names are those a person would use: "Commerzbank vormals Dresdner Bank" is "Commerzbank".
"""
import glob, json, os, re, sys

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


# a company's form at the end of its name, in any country; what a name in capitals keeps
FORM = re.compile(r'[\s,]+(?:public limited company|p\.?l\.?c\.?|ltd\.?|limited|l\.l\.c\.?|inc\.?|s\.?\s?p\.?\s?a\.?|s\.?\s?a\.?(?:\s?u\.?)?|n\.?v\.?|b\.?v\.?|a/s|as|asa|ab(?:\s?\(publ\))?|\(publ\)|oyj|oy|d\.?\s?d\.?|a\.\s?d\.?|a\.\s?s\.?|ag|sp\.?\s?z\s?o\.?\s?o\.?|zrt\.?|nyrt\.?|e\.?\s?gen\.?.*|gmbh|reg\.?\s?gen\.?.*|aktiengesellschaft|jsc|ojsc|cjsc|pjsc)$', re.I)
NAMES = {'SAN', 'CAJA', 'BANK', 'AID', 'NORD', 'NEW', 'CASA', 'BANC', 'UNIO', 'SUD', 'EST', 'OST', 'WEST', 'EAST', 'CITY', 'CO', 'CO.', 'LTD', 'SAO', 'RIO', 'POST', 'ONE', 'FIRE', 'LIFE', 'FUND'}   # short, and no letters for something
SMALL = {'EN', 'PER', 'VAN', 'OG', 'OCH', 'EL', 'LOS', 'LAS', 'AU', 'A', 'OF', 'DE', 'DEL', 'DI', 'DA', 'DO', 'DU', 'DES', 'THE', 'AND', 'UND', 'ET', 'E', 'Y', 'LA', 'LE', 'IN', 'I', 'DELLA', 'D'}

def plain(n, country):
	n = re.sub(r'\s{2,}', ' ', n).strip(' -,')
	# a legal form written out, a branch, a note on the bank's state
	n = re.sub(r"[\s,-]+(?:registrierte genossenschaft|societ[aà]['’]? (?:cooperativa|per azioni)|soc\.? coop|sucursal en|succursale (?:de|di|en|in)|spółka akcyjna|\*\s*\().*$", '', n, flags=re.I)
	n = re.sub(r',?\s+(?:S\.E\.|(?:[A-Z][a-z]+ )?Branch)$', '', n)
	if country == 'CH':
		n = re.sub(r'\s+-\s.*$', '', n)
		if re.match(r'UBS\b', n):
			return 'UBS'
	if country == 'AT' and re.search(r'bank austria', n, re.I):
		return 'Bank Austria'
	for _ in range(3):
		m = FORM.sub('', n)
		if m == n or len(m) < 3:
			break
		n = m.strip(' -,')
	if n == n.upper() and re.search(r'[A-Z]{5}|\bBANK\b', n):
		n = ' '.join(w.lower() if i and w in SMALL else (w if len(w) < 5 and w not in NAMES else w.capitalize()) for i, w in enumerate(n.split(' ')))
	return n.strip(' -,')

q = lambda s: "'" + str(s).replace('\\', '\\\\').replace("'", "\\'") + "'"

def write(path, country, rows):
	code, bic = {}, {}
	for r in rows:
		n = name(r['name']) if country == 'DE' else plain(r['name'], country)
		# the branches abroad of a bank whose name must not stand outside the German list (tools/repo/private_names.tsv) are left out
		if not n or re.search(r'bundesbank', n, re.I) or (country != 'DE' and re.match(r'aareal', n, re.I)):
			continue
		for c in r.get('bank_codes') or [r.get('bank_code')]:
			if c and (r.get('primary') or c not in code):
				code[c] = n
		if r.get('bic') and (r.get('primary') or r['bic'][:8] not in bic):
			bic.setdefault(r['bic'][:8], n)
	if not code:
		return 0
	names = sorted(set(code.values()) | set(bic.values()))
	at = {n: i for i, n in enumerate(names)}
	# a number as PHP keeps it: "0100" stays a text, "10010010" is a number
	k = lambda c: c if re.fullmatch(r'[1-9]\d*', c) else q(c)
	out = ['<?php', '', "/* Made by tools/banks.py out of the national list of bank codes (via schwifty, MIT). Not to be changed by hand. */", 'return [',
		"\t'names' => [" + ', '.join(q(n) for n in names) + '],', "\t'code' => [" + ', '.join(f"{k(c)} => {at[n]}" for c, n in sorted(code.items())) + '],',
		"\t'bic' => [" + ', '.join(f"{q(b)} => {at[n]}" for b, n in sorted(bic.items())) + '],', '];', '']
	open(path, 'w', encoding='utf8').write('\n'.join(out))
	return len(code)

root = sys.argv[1]
by = {}
for f in sorted(glob.glob(root + '/bank_registry/*.json')):
	d = json.load(open(f, encoding='utf8'))
	for r in d['entries'] if isinstance(d, dict) else d:
		by.setdefault(r['country_code'], []).append(r)
os.makedirs('lib/Data/banks', exist_ok=True)
for c, rows in sorted(by.items()):
	print(c, write('lib/Data/banks.php' if c == 'DE' else f'lib/Data/banks/{c.lower()}.php', c, rows), end='  ')

# the make-up of an IBAN: its signs after country and check digits (n digit, a capital, c either), where the bank's code and the account stand
gen, over = (json.load(open(f'{root}/iban_registry/{x}.json', encoding='utf8')) for x in ('generated', 'overwrite'))
out = ['<?php', '', '/* Made by tools/banks.py out of the IBAN register (via schwifty, MIT): signs, start and length of the bank\'s code, of the account (0, 0: not told). */', 'return [']
for c in sorted(set(gen) | set(over)):
	m = {**gen.get(c, {}), **over.get(c, {})}
	p = {**gen.get(c, {}).get('positions', {}), **over.get(c, {}).get('positions', {})}
	signs = ''.join(t * int(n) for n, t in re.findall(r'(\d+)!?([nac])', m.get('bban_spec', '')))
	if not signs or len(signs) != m.get('bban_length'):
		print('\nleft out:', c, m.get('bban_spec'))
		continue
	b, e = p.get('bank_code', [0, 0])
	if m.get('bic_lookup_components') == ['bank_code', 'branch_code']:
		e = p['branch_code'][1]
	x, y = p.get('account_code', [0, 0])
	if c in ('NO', 'BE', 'FI'):
		x, y = 0, len(signs)   # there the account number people know is the whole of it, bank and check digit included
	out.append(f"\t'{c}' => ['{signs}', {b}, {e - b}, {x}, {y - x}],")
open('lib/Data/iban.php', 'w', encoding='utf8').write('\n'.join(out + ['];', '']))
print('\n', len(out) - 4, 'countries')
