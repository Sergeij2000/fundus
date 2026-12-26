#!/usr/bin/env python3
"""The Fundus help from its one source per language (1.2.7.112).

  src/help/help.de.md, help.en.md   the text – EDIT ONLY HERE
  tools/help/build.py               → help/help.de.html, help.en.html (shown in Fundus)
  tools/help/build.py --check       do the delivered files match the source? (exit code 1 if not)
  tools/help/build.py --pictures D  → img/help/<lang>-<name>-light|dark.webp from the screenshots in
                                      D/<lang>/<name>-light|dark.png (tools/help/shots.js); needs Pillow
  tools/help/build.py --docs D      → D/HILFE.md, D/HELP.md for GitHub, pictures from ../img/help
  tools/help/build.py --page L S D B → the GitHub page S (language L) as D, help pictures from B (1.3.0.0)
  tools/help/build.py --links D     every link and picture in the Markdown pages of D leads somewhere (exit code 1 if not)

What the Markdown may use: #, ##, ### with {#id}, paragraphs, lists, tables, > notes, **b**, *i*, `code`,
[text](#id), ![what it shows](picture-name 40%) – 40 % of the text's width, on the screen and on paper;
(picture-name 40% right): at the right, the text beside it – the block before the picture (right:3 = the three before)
and all that follows up to the next heading; only where the whole section is about this one picture (1.2.7.116, Jo).
Every other picture stands right below the sentence that speaks of it – and :icon-name: – the picture of the real button, taken
from the file that draws it, so the help never shows a stale one. Standard library only (but --pictures)."""
import html
import os
import re
import struct
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
LANGS = {'de': ('HILFE.md', 'Inhalt'), 'en': ('HELP.md', 'Contents')}
# icon name -> (file, how to find it): '#id' = the svg of that button (nth), 'NAME' = a constant in a script
ICONS = {
    'gear': ('templates/app.php', '#fa-account', 0), 'filter': ('templates/app.php', '#fa-filter-btn', 0),
    'plus': ('templates/app.php', '#fa-add', 0), 'info': ('templates/app.php', '#fa-viewer-info', 0),
    'find': ('templates/app.php', '#fa-viewer-find', 0), 'tag': ('templates/app.php', '#fa-viewer-props', 0),
    'edit': ('templates/app.php', '#fa-viewer-edit', 0), 'check': ('templates/app.php', '#fa-viewer-edit', 1),
    'full': ('templates/app.php', '#fa-viewer-full', 0), 'share': ('templates/app.php', '#fa-viewer-share', 0),
    'puzzle': ('templates/app.php', '#fa-bm-open', 0), 'help': ('templates/app.php', '#fa-help-open', 0),
    'logout': ('templates/app.php', '#fa-logout', 0),
    'star': ('src/js/collect/01-favourites.js', 'STAR', 0),
    'trash': ('src/js/swipe/00-swipe.js', 'BIN', 0), 'spam': ('src/js/swipe/00-swipe.js', 'SHIELD', 0),
    'lock': ('src/js/ask/00-ask.js', 'LOCK', 0),
}
TEXT = 760   # the text's width in CSS pixels (.fx-help-doc without its margins; paper is about as wide)
# written where no icon can be drawn (the PDF for printing on the iPhone); other icons have their name beside them
ALT = {'info': ' data-alt="(i)"', 'plus': ' data-alt="+"'}
LINE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'


PIC = r'^!\[(.*)\]\(([a-z0-9-]+) (\d+)%(?: (right)(?::(\d))?)?\)$'


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def icon(name):
    """The svg of a real button, 15 px."""
    if name not in ICONS:
        raise SystemExit('unknown icon :icon-' + name + ':')
    rel, where, nth = ICONS[name]
    text = read(rel)
    if where[0] == '#':
        at = text.index('id="' + where[1:] + '"')
        svgs = re.findall(r'<svg.*?</svg>', text[at:text.index('</button>', at)], re.S)
        svg = svgs[nth]
        attrs = ' '.join(m for m in re.findall(r'(?:fill|stroke[a-z-]*)="[^"]*"', svg[:svg.index('>')]))
        inner = svg[svg.index('>') + 1:-6]
    else:
        m = re.search(r'const ' + where + r" = (?:svg\()?'(.*?)'", text)
        if not m:
            raise SystemExit(rel + ': no ' + where)
        inner = re.sub(r'^<svg[^>]*>|</svg>$', '', m.group(1))
        attrs = '' if 'currentColor' in inner else LINE
    return '<svg width="15" height="15" viewBox="0 0 24 24" ' + (attrs + ' ' if attrs else '') + 'aria-hidden="true">' + inner.strip() + '</svg>'


def size(rel):
    """Width and height of a webp in CSS pixels (shots.js takes 1.5 pixels per point)."""
    with open(os.path.join(ROOT, rel), 'rb') as f:
        b = f.read(40)
    kind = b[12:16]
    if kind == b'VP8 ':
        w, h = struct.unpack('<HH', b[26:30])
        w, h = w & 0x3fff, h & 0x3fff
    elif kind == b'VP8L':
        n = struct.unpack('<I', b[21:25])[0]
        w, h = (n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1
    else:
        w, h = int.from_bytes(b[24:27], 'little') + 1, int.from_bytes(b[27:30], 'little') + 1
    return round(w / 1.5), round(h / 1.5)


def inline(t):
    codes = []

    def keep(s):
        codes.append(s)
        return '\0' + str(len(codes) - 1) + '\0'
    t = re.sub(r'`([^`]+)`', lambda m: keep('<code>' + html.escape(m[1], False) + '</code>'), t)
    t = html.escape(t, False)
    t = re.sub(r':icon-([a-z]+):', lambda m: keep('<span class="fx-hbtn"' + ALT.get(m[1], '') + '>' + icon(m[1]) + '</span>'), t)
    t = re.sub(r'\[([^\]]+)\]\((#[a-z0-9-]+)\)', r'<a href="\2">\1</a>', t)
    # a page on the internet opens beside Fundus, never in its place (1.3.4.0)
    t = re.sub(r'\[([^\]]+)\]\((https://[^)\s]+)\)', r'<a href="\2" target="_blank" rel="noopener noreferrer">\1</a>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    return re.sub('\0(\\d+)\0', lambda m: codes[int(m[1])], t)


def picture(lang, alt, name, share, right=False):
    imgs = ''
    for look in ('light', 'dark'):
        rel = 'img/help/' + lang + '-' + name + '-' + look + '.webp'
        w, h = size(rel)
        w, h = round(TEXT * share / 100), round(TEXT * share / 100 * h / w)
        imgs += ('<img class="fx-shot-' + look + '" src="help-img/' + os.path.basename(rel) + '" alt="' + html.escape(alt)
                 + '" width="' + str(w) + '" height="' + str(h) + '" loading="lazy">')
    return '<figure class="fx-help-shot' + (' fx-right' if right else '') + '">' + imgs + '</figure>'


def flows(blocks):
    """Groups the blocks: a list of ('one', block) and ('flow', picture, blocks before it, blocks after it)."""
    out = []
    i = 0
    while i < len(blocks):
        m = re.match(PIC, blocks[i])
        if not m or not m[4]:
            out.append(('one', blocks[i]))
            i += 1
            continue
        lead = [out.pop()[1] for _ in range(int(m[5] or 1))][::-1]
        rest = []
        i += 1
        while i < len(blocks):
            b, p = blocks[i], re.match(PIC, blocks[i])
            # the blocks a following picture at the right takes along
            ahead = next((k for k in range(1, 4) if i + k < len(blocks) and (n := re.match(PIC, blocks[i + k])) and n[4] and k <= int(n[5] or 1)), 0)
            if b.startswith('#') or ahead or (p and (p[4] or int(p[3]) + int(m[3]) > 96)):
                break
            rest.append(b)
            i += 1
        out.append(('flow', blocks[i - len(rest) - 1], lead, rest))
    return out


def cells(row):
    return [c.strip() for c in row.strip().strip('|').split('|')]


def block_html(lang, block):
    out = []
    lines = block.split('\n')
    first = lines[0]
    m = re.match(r'^(#{1,3}) (.+?)(?: \{#([a-z0-9-]+)\})?$', first)
    if m:
        if len(m[1]) > 1:
            out.append('<h' + str(len(m[1])) + (' id="' + m[3] + '"' if m[3] else '') + '>' + inline(m[2]) + '</h' + str(len(m[1])) + '>')
    elif first.startswith('!['):
        p = re.match(PIC, first)
        if not p:
            raise SystemExit('a picture needs its width: ' + first)
        out.append(picture(lang, p[1], p[2], int(p[3]), bool(p[4])))
    elif first.startswith('|'):
        out.append('<table>\n<tr>' + ''.join('<th>' + inline(c) + '</th>' for c in cells(first)) + '</tr>')
        out += ['<tr>' + ''.join('<td>' + inline(c) + '</td>' for c in cells(r)) + '</tr>' for r in lines[2:]]
        out.append('</table>')
    elif first.startswith('> '):
        out.append('<p class="fx-tip">' + inline(' '.join(x[2:] for x in lines)) + '</p>')
    elif re.match(r'^(- |\d+\. )', first):
        tag = 'ul' if first[0] == '-' else 'ol'
        out.append('<' + tag + '>')
        out += ['<li>' + inline(re.sub(r'^(- |\d+\. )', '', x)) + '</li>' for x in lines]
        out.append('</' + tag + '>')
    else:
        out.append('<p>' + '<br>'.join(inline(x) for x in lines) + '</p>')
    return '\n'.join(out)


def item_html(lang, item):
    if item[0] == 'one':
        return block_html(lang, item[1])
    # on a narrow screen the picture goes below its text (CSS: fx-after)
    _, pic, lead, rest = item
    out = ['<div class="fx-flow">', block_html(lang, pic)] + [block_html(lang, x) for x in lead]
    if rest:
        out += ['<div class="fx-after">'] + [block_html(lang, x) for x in rest] + ['</div>']
    return '\n'.join(out + ['</div>'])


def to_html(lang):
    src = read('src/help/help.' + lang + '.md')
    heads = re.findall(r'^## (.+?) \{#([a-z0-9-]+)\}$', src, re.M)
    out = ['<!-- Built by tools/help/build.py from src/help/help.' + lang + '.md – edit only there. -->',
           '<h2 id="fh-top">' + LANGS[lang][1] + '</h2>', '<ol class="fx-toc">']
    out += ['<li><a href="#' + i + '">' + inline(t) + '</a></li>' for t, i in heads] + ['</ol>']
    items = flows(re.split(r'\n{2,}', src.strip()))
    i = 0
    while i < len(items):
        # what belongs together stays on one printed page: headings, their first block, and a picture with its sentence
        group = []
        while i < len(items) and items[i][0] == 'one' and items[i][1].startswith('#'):
            group.append(items[i])
            i += 1
        if i < len(items) and not (items[i][0] == 'one' and items[i][1].startswith('|')):
            group.append(items[i])
            i += 1
            # "There are three:" – with what it announces
            while i < len(items) and group[-1][0] == items[i][0] == 'one' and group[-1][1].endswith(':') and items[i][1][0] not in '|#!':
                group.append(items[i])
                i += 1
            if i < len(items) and items[i][0] == 'one' and items[i][1].startswith('!['):
                group.append(items[i])
                i += 1
        elif not group:
            group.append(items[i])
            i += 1
        out += ['<div class="fx-keep">'] if len(group) > 1 else []
        out += [item_html(lang, x) for x in group]
        out += ['</div>'] if len(group) > 1 else []
    text = '\n'.join(out) + '\n'
    ids = set(re.findall(r' id="([^"]+)"', text))
    for a in re.findall(r'href="#([^"]+)"', text):
        if a not in ids:
            raise SystemExit('help.' + lang + '.md: link to #' + a + ' leads nowhere')
    if '**' in text or ':icon-' in text:
        raise SystemExit('help.' + lang + '.md: a mark was left over')
    return text


def github_picture(lang, base, m):
    """A picture for GitHub, light or dark as the reader has it."""
    size('img/help/' + lang + '-' + m[2] + '-light.webp')   # there at all?
    src = base + '/' + lang + '-' + m[2]
    return ('<picture><source media="(prefers-color-scheme: dark)" srcset="' + src + '-dark.webp"><img src="' + src
            + '-light.webp" alt="' + html.escape(m[1]) + '" width="' + m[3] + '%"' + (' align="right"' if m[4] else '') + '></picture>')


def page(lang, source, dest, base):
    with open(source, encoding='utf-8') as f:
        # a picture inside a numbered list is indented and stays so
        text = re.sub(r'^( *)(!\[.*)$', lambda x: x[1] + re.sub(PIC, lambda m: github_picture(lang, base, m), x[2]), f.read(), flags=re.M)
    if re.search(r'^ *!\[', text, re.M) or '{{' in text:
        raise SystemExit(source + ': a mark was left over')
    with open(dest, 'w', encoding='utf-8') as f:
        f.write(text)


def links(folder):
    """Links and pictures of the pages at the top and in docs/: the file is there, the jump mark too."""
    bad = 0
    pages = [os.path.join(d, f) for d in (folder, os.path.join(folder, 'docs')) for f in sorted(os.listdir(d)) if f.endswith('.md')]
    for p in pages:
        if os.path.basename(p) in ('CHANGELOG.md', 'OFFEN.md'):
            continue
        with open(p, encoding='utf-8') as f:
            text = re.sub(r'```.*?```|`[^`\n]*`', '', f.read(), flags=re.S)
        for to in re.findall(r'\]\(([^)\s]+)\)|(?:src|srcset|href)="([^"]+)"', text):
            to = to[0] or to[1]
            if re.match(r'[a-z]+:', to):
                continue
            rel, _, mark = to.partition('#')
            target = os.path.normpath(os.path.join(os.path.dirname(p), rel)) if rel else p
            ok = os.path.exists(target)
            if ok and mark:
                with open(target, encoding='utf-8') as f:
                    ok = 'id="' + mark + '"' in f.read()
            if not ok:
                bad += 1
                print(os.path.relpath(p, folder) + ': ' + to + ' leads nowhere')
    return 1 if bad else 0


def to_docs(lang, folder):
    """For GitHub: the same text, pictures by the reader's look, icons as files."""
    src = read('src/help/help.' + lang + '.md')
    os.makedirs(os.path.join(folder, 'icons'), exist_ok=True)
    heads = re.findall(r'^## (.+?) \{#([a-z0-9-]+)\}$', src, re.M)
    toc = '\n'.join(str(n) + '. [' + t + '](#' + i + ')' for n, (t, i) in enumerate(heads, 1))
    src = src.replace('\n## ', '\n' + toc + '\n\n## ', 1)
    src = re.sub(r'^(#{2,3}) (.+?) \{#([a-z0-9-]+)\}$', r'<a id="\3"></a>' + '\n\n' + r'\1 \2', src, flags=re.M)

    def ico(m):
        with open(os.path.join(folder, 'icons', m[1] + '.svg'), 'w', encoding='utf-8') as f:
            f.write(icon(m[1]).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor', '#b8860b'))
        return '<img src="icons/' + m[1] + '.svg" alt="' + m[1] + '" width="18" align="center">'
    parts = []
    for kind, *part in flows(re.split(r'\n{2,}', src.strip())):
        # GitHub shows align and width of a picture; the line after ends the text beside it
        parts += [part[0]] if kind == 'one' else [part[0]] + part[1] + part[2] + ['<br clear="all">']
    src = '\n\n'.join(parts) + '\n'
    src = re.sub(PIC, lambda m: github_picture(lang, '../img/help', m), src, flags=re.M)
    src = re.sub(r':icon-([a-z]+):', ico, src)
    src = re.sub(r'^(\*\*.+\*\*)\n(?=\S)', r'\1<br>\n', src, flags=re.M)
    with open(os.path.join(folder, LANGS[lang][0]), 'w', encoding='utf-8') as f:
        f.write(src)


def pictures(folder):
    import io
    from PIL import Image
    want = {lg + '-' + n + '-' + k for lg in LANGS for _, n, *_ in re.findall(PIC, read('src/help/help.' + lg + '.md'), re.M) for k in ('light', 'dark')}
    dest = os.path.join(ROOT, 'img', 'help')
    total = 0
    for name in sorted(want):
        lg, rest = name.split('-', 1)
        src, there = os.path.join(folder, lg, rest + '.png'), os.path.join(dest, name + '.webp')
        if not os.path.exists(src) and os.path.exists(there):
            total += os.path.getsize(there)   # taken before, not repeated: stays as it is
            continue
        im = Image.open(src).convert('RGB')
        if im.width > 1140:
            im = im.resize((1140, round(im.height * 1140 / im.width)), Image.LANCZOS)
        best = None
        for opt in ({'quality': 66}, {'lossless': True}):
            b = io.BytesIO()
            im.save(b, 'WEBP', method=6, **opt)
            best = b.getvalue() if best is None or len(b.getvalue()) < len(best) else best
        with open(os.path.join(dest, name + '.webp'), 'wb') as f:
            f.write(best)
        total += len(best)
    for f in os.listdir(dest):
        if f.endswith('.webp') and f[:-5] not in want:
            os.remove(os.path.join(dest, f))
    print(len(want), 'pictures,', round(total / 1048576, 2), 'MB')


def main(a):
    if a[:1] == ['--pictures']:
        pictures(a[1])
    elif a[:1] == ['--docs']:
        for lg in LANGS:
            to_docs(lg, a[1])
        return 0
    elif a[:1] == ['--page']:
        page(*a[1:5])
        return 0
    elif a[:1] == ['--links']:
        return links(a[1])
    bad = 0
    for lg in LANGS:
        rel, text = 'help/help.' + lg + '.html', to_html(lg)
        if a[:1] == ['--check']:
            same = os.path.exists(os.path.join(ROOT, rel)) and read(rel) == text
            bad += not same
            print(rel, 'ok' if same else 'does NOT match src/help')
        else:
            with open(os.path.join(ROOT, rel), 'w', encoding='utf-8') as f:
                f.write(text)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
