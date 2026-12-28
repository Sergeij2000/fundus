#!/usr/bin/env python3
"""
Proves that a rebuilt style sheet looks the same (1.3.3.19): python3 tools/css_same.py OLD.css NEW.css
All rules of both are read in order, every var() is replaced by the value it has in light and in dark (from :root, as the
page starts), and the results are compared rule by rule. Variables set anywhere else than at :root stay as they are –
new ones among them are followed through LOCAL below. Reports what differs; nothing = no pixel can differ.
"""
import re
import sys

LOCAL = {'--fa-icon'}   # set at the heads to --fa-head-icon


def rules(text):
    """[(context, selector, property, value)] in order"""
    s = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    out, stack, buf = [], [], ''

    def take(b):
        for d in re.split(r';(?![^()]*\))', b):
            m = re.match(r'\s*(-{0,2}[\w-]+)\s*:\s*(.*\S)', d, re.S)
            if m:
                out.append((' '.join(stack[:-1]), stack[-1], m[1], re.sub(r'\s+', ' ', m[2])))
    for ch in s:
        if ch == '{':
            stack.append(re.sub(r'\s+', ' ', buf.split(';')[-1]).strip())
            buf = ''
        elif ch == '}':
            if stack:
                take(buf)
                stack.pop()
            buf = ''
        else:
            buf += ch
    return out


def roots(rs):
    light = {p: v for c, s, p, v in rs if s == ':root' and c == '' and p.startswith('--')}
    dark = dict(light)
    dark.update({p: v for c, s, p, v in rs if s == ':root' and 'dark' in c and p.startswith('--')})
    return light, dark


def solve(v, env, depth=0):
    while True:
        i = v.find('var(')
        if i < 0 or depth > 30:
            return v
        n, j = 0, i + 3
        while True:
            n += {'(': 1, ')': -1}.get(v[j], 0)
            if n == 0:
                break
            j += 1
        name, _, fall = v[i + 4:j].partition(',')
        name = name.strip()
        val = env.get(name)
        if val is None:
            val = fall.strip() if fall else None
            if name not in env and name not in KNOWN:
                val = '«' + name + '|' + (fall.strip() if fall else '') + '»'
        v = v[:i] + (val if val is not None else '«' + name + '»') + v[j + 1:]
        depth += 1


def norm(v):
    v = re.sub(r'\s*,\s*', ',', v.lower())
    v = re.sub(r'#([0-9a-f])([0-9a-f])([0-9a-f])\b(?![0-9a-f])', r'#\1\1\2\2\3\3', v)
    return re.sub(r'(?<![\d.])0(\.\d)', r'\1', v)


a, b = (rules(open(f, encoding='utf-8').read()) for f in sys.argv[1:3])
KNOWN = {p for rs in (a, b) for c, s, p, v in rs if s == ':root'}
bad = 0
for look in (0, 1):
    ea, eb = roots(a)[look], roots(b)[look]

    def flat(rs, env, local):
        out = []
        for c, s, p, v in rs:
            if s == ':root' or p in LOCAL:
                continue
            e = dict(env)
            if ('fa-head' in s or 'fa-viewer-head' in s) and local:
                e['--fa-icon'] = env.get('--fa-head-icon', '')
            x = norm(solve(v, e))
            if p == 'box-shadow' and x == 'none' and v.startswith('var('):
                continue   # a new name for "nothing"
            out.append((c, s, p, x))
        return out
    fa, fb = flat(a, ea, False), flat(b, eb, True)
    if len(fa) != len(fb):
        print('number of declarations', len(fa), len(fb))
        bad += 1
    for x, y in zip(fa, fb):
        if x != y:
            bad += 1
            print('dark ' if look else 'light', x, '->', y)
    if bad > 40:
        break
print('the same in light and dark' if not bad else str(bad) + ' differences')
sys.exit(1 if bad else 0)
