#!/usr/bin/env python3
"""The CHANGELOG.md of the App Store package (1.1.2.43).

Fundus counts X.Y.Z.B; the store knows only X.Y.Z and reads headings "## X.Y.Z" (its rule:
^## (\\d+\\.\\d+\\.\\d+)). Every store version X.Y.Z (= Fundus X.Y.Z.0) gets ONE section with all the
changes since the store version before it: the builds in between and X.Y.Z.0 itself. Builds after
the newest X.Y.Z.0 are not in the store yet and stay out. When X.Y.Z.0 starts with "<!-- sums up -->",
its own text already sums the builds up and stands alone (1.3.0.0: 170 builds since the version before).

    store_changelog.py CHANGELOG.md > CHANGELOG.store.md
"""
import re
import sys

HEAD = re.compile(r'^## v?(\d+)\.(\d+)\.(\d+)\.(\d+)\s*[—–-]?\s*(.*)$')

SUMS_UP = '<!-- sums up -->'


def main(path):
    lines = open(path, encoding='utf-8').read().split('\n')
    sections = []   # (version tuple, date, body lines), as in the file: newest first
    cur = None
    for ln in lines:
        m = HEAD.match(ln)
        if m:
            cur = (tuple(int(x) for x in m.group(1, 2, 3, 4)), m.group(5).strip(), [])
            sections.append(cur)
        elif cur is not None:
            cur[2].append(ln)
    out = []
    pending = []
    for ver, date, body in reversed(sections):   # oldest first
        text = '\n'.join(body).strip('\n')
        if text:
            pending.append(text)
        if ver[3] == 0:
            if text.startswith(SUMS_UP):
                pending = [text[len(SUMS_UP):].strip('\n')]
            out.append('## %d.%d.%d – %s\n\n%s\n' % (ver[0], ver[1], ver[2], date, '\n\n'.join(pending)))
            pending = []
    sys.stdout.write('# Changelog\n\nAll notable changes to Fundus in the Nextcloud App Store '
                     '(entries before 1.1.2 partly in German).\n\n' + '\n'.join(reversed(out)))


if __name__ == '__main__':
    main(sys.argv[1])
