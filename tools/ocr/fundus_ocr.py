#!/usr/bin/env python3
"""Fundus OCR service (Fundus 1.1.1.88).

A small helper that runs on the Nextcloud server itself, outside Nextcloud. Fundus inside a
Nextcloud snap (or a container) cannot start programs of the host, but it can ask a local web
address - so this service takes PDFs, runs ocrmypdf on them and keeps the PDFs with an
invisible text layer ready. Pages that already carry text are left as they are (--skip-text).

Since 1.1.1.78 the work is done here, one PDF after the other, in a thread of its own: Fundus
hands a PDF over and fetches the result in a later background run. Nextcloud's background
run never waits for ocrmypdf (before, a long PDF held up all of Nextcloud's background jobs).

Only Python's standard library is used. Installed and started by fundus_ocr_setup.sh (systemd
unit "fundus-ocr"); it listens on 127.0.0.1 unless told otherwise and answers only requests that
carry the shared key (header X-Fundus-Key).

  GET    /info                  -> {"service", "ocrmypdf", "langs": [...]}
  POST   /jobs?lang=deu+eng[&oversample=400][&who=<hex>][&redo=1]   body: the PDF -> 202 {"id"}
         (read=1: only the text is wanted, recognised from the pages' picture – the PDF's own text is nonsense, Fundus 1.3.6.20)
         (redo: the PDF's own earlier recognition is replaced – it gave nonsense, Fundus 1.2.6.53)
         (who: the user, hashed – users take turns)
                                (oversample: small scans recognised at this resolution, 1.1.1.83)
  GET    /jobs/<id>             -> {"state": queued|running|done|failed, "error", "detail", "missing": [pages left without text]}
  GET    /jobs/<id>/pdf         -> the new PDF (state done)
  DELETE /jobs/<id>             -> forgets the job and its files
  POST   /still?size=N&head=H   body: the first H bytes of a video, then its last bytes (size N in all)
                                -> 200 a JPEG of its first picture, 422 no picture (Fundus 1.2.7.83: Nextcloud's
                                own video previews need ffmpeg in Nextcloud – a snap has none; the server has)

Settings (environment): FUNDUS_OCR_BIND, FUNDUS_OCR_PORT, FUNDUS_OCR_KEYFILE, FUNDUS_OCR_JOBS,
FUNDUS_OCR_TIMEOUT (seconds per PDF; with read=1 per turn, EVERY PAGE), FUNDUS_OCR_MAX_MB, FUNDUS_OCR_BIN (the ocrmypdf program),
FUNDUS_OCR_DIR (where jobs wait; default a folder in the temp directory - the setup puts it on the
disk, /var/lib/fundus-ocr, since 1.2.0.2: the temp directory can be a small RAM disk; the programs'
temporary files stay in the temp directory and are removed after every PDF).
"""

import hmac
import json
import os
import re
import secrets
import shutil
import signal
import sys
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse


SERVICE = '18'
BIND = os.environ.get('FUNDUS_OCR_BIND', '127.0.0.1')
PORT = int(os.environ.get('FUNDUS_OCR_PORT', '8783'))
KEYFILE = os.environ.get('FUNDUS_OCR_KEYFILE', '/etc/fundus-ocr/key')
# CPU cores per PDF: all of the server's by default (1.1.1.96, Jo: 2 of 4 were used)
JOBS = os.environ.get('FUNDUS_OCR_JOBS', '').strip() or str(os.cpu_count() or 2)
TIMEOUT = int(os.environ.get('FUNDUS_OCR_TIMEOUT', '1800'))
MAX_BYTES = int(os.environ.get('FUNDUS_OCR_MAX_MB', '300')) * 1024 * 1024
OCR_BIN = os.environ.get('FUNDUS_OCR_BIN', 'ocrmypdf')
FFMPEG = os.environ.get('FUNDUS_OCR_FFMPEG', 'ffmpeg')
STILL_MAX = 3 * 1024 * 1024 * 1024    # a video sent whole is at most this big
STILL_SIDE = 480                     # the still's longer side
WORK = os.environ.get('FUNDUS_OCR_DIR', os.path.join(tempfile.gettempdir(), 'fundus-ocr-jobs'))
MAX_WAITING = 20                 # jobs accepted but not yet done
FORGET_AFTER = 24 * 3600         # results nobody fetched are removed after a day
LANG_RE = re.compile(r'^[a-z][a-z_]{1,15}(\+[a-z][a-z_]{1,15}){0,15}$')
ID_RE = re.compile(r'^[A-Za-z0-9_-]{8,64}$')

# ocrmypdf's exit codes, as names Fundus can show
EXIT_NAMES = {
    1: 'bad_args', 2: 'input_file', 3: 'missing_dependency', 4: 'invalid_output_pdf',
    5: 'file_access_error', 6: 'already_done_ocr', 7: 'child_process_error', 8: 'encrypted_pdf',
    9: 'invalid_config', 10: 'pdfa_conversion_failed', 15: 'other_error',
}

lock = threading.Lock()          # guards the job files' states
wake = threading.Event()         # a new job: the worker looks at once
_cache = {'t': 0.0, 'info': None}


def the_key():
    # systemd hands the key over as a credential (LoadCredential=key:...), else the key file
    cred = os.environ.get('CREDENTIALS_DIRECTORY')
    path = os.path.join(cred, 'key') if cred else KEYFILE
    try:
        with open(path, encoding='utf-8') as f:
            return f.read().strip()
    except OSError:
        return ''


def clean_tmp():
    """Removes what ocrmypdf left in the temp folder. A killed ocrmypdf cannot clean up, and its leftovers
    filled a server's RAM disk (Fundus 1.2.0.2). The programs keep using the temp folder itself: Ghostscript
    may only write there (1.2.0.2 gave them a folder on the disk - every PDF failed at once, 1.2.2.3).
    One PDF at a time, so after a job everything named ocrmypdf.* is a leftover."""
    tmp = tempfile.gettempdir()
    try:
        for name in os.listdir(tmp):
            if name.startswith('ocrmypdf.'):
                shutil.rmtree(os.path.join(tmp, name), ignore_errors=True)
    except OSError:
        pass


GS_DIR = 'fundus-gs-'


def gs_place(src):
    """A folder for Ghostscript with a copy of the PDF in it. On some servers it may read and write in the temp folder ONLY (AppArmor;
    1.2.2.3): every file for it and from it lies here, never beside the job (1.3.6.27: service 15 forgot that, and read=1 always took
    the slow way). clean_gs() removes it. @return (folder, the copy)"""
    t = tempfile.mkdtemp(prefix=GS_DIR)
    shutil.copyfile(src, os.path.join(t, 'in.pdf'))
    return t, os.path.join(t, 'in.pdf')


def clean_gs():
    tmp = tempfile.gettempdir()
    for name in os.listdir(tmp):
        if name.startswith(GS_DIR):
            shutil.rmtree(os.path.join(tmp, name), ignore_errors=True)


def run(cmd, timeout=30):
    """Runs a program in a process group of its own: on timeout the whole group is killed (ocrmypdf,
    tesseract, Ghostscript …), nothing of it runs on."""
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        # when memory runs out the kernel takes the program, not this service (OUT OF MEMORY below); what it starts inherits this
        with open('/proc/%d/oom_score_adj' % p.pid, 'w', encoding='ascii') as f:
            f.write('1000')
    except OSError:
        pass
    try:
        out, err = p.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(p.pid, signal.SIGKILL)
        except OSError:
            pass
        p.communicate()
        raise
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)


_help = {}


def has_option(opt):
    """Whether this ocrmypdf knows an option (its --help, asked once)."""
    if 'text' not in _help:
        try:
            _help['text'] = run([OCR_BIN, '--help'], timeout=60).stdout or ''
        except Exception:  # noqa: BLE001
            _help['text'] = ''
    return opt in _help['text']


def render_failed(res):
    """ocrmypdf could not turn a page into a picture (Ghostscript and the like)."""
    t = (res.stderr or '').lower()
    return 'rasteriz' in t or 'ghostscript' in t or 'render' in t and 'error' in t


def broken_input(res):
    """A PDF ocrmypdf could not take in or put out cleanly (1.1.2.92, Jo's list): a picture with broken
    data ("broken data stream when reading image file") or a result that failed ocrmypdf's own check
    (invalid_output_pdf). A repaired / rewritten copy is tried then."""
    t = (res.stderr or '').lower()
    return res.returncode == 4 or 'broken data stream' in t or 'image file is truncated' in t or 'cannot identify image' in t


def too_big(res):
    """A page that would be drawn far too large (1.1.2.72, Jo: approach charts with a picture placed very
    small, so ocrmypdf drew the page at almost 4000 dpi – 1.4 billion pixels, above the picture library's
    limit). Such pages are better left without text than eating the server's memory."""
    t = (res.stderr or '')
    return 'DecompressionBomb' in t or 'exceeds limit of' in t


def gs_rewrite(cmd, src, dst, d):
    """A copy rewritten by Ghostscript with its pictures newly packed (1.1.2.92/94): a broken JPEG is read
    as far as it goes – Ghostscript passes JPEGs through unchanged unless told not to."""
    gs = shutil.which('gs')
    if not gs:
        return
    try:
        t, inside = gs_place(src)
        again = os.path.join(t, 'fixed_gs.pdf')
        r = run([gs, '-q', '-dNOPAUSE', '-dBATCH', '-dSAFER', '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/prepress',
                 '-dPassThroughJPEGImages=false', '-dPassThroughJPXImages=false', '-o', again, inside], timeout=TIMEOUT)
        if r.returncode == 0 and os.path.isfile(again) and os.path.getsize(again) > 0:
            yield cmd[:-2] + [again, dst], 'rewritten by Ghostscript'
    except Exception:  # noqa: BLE001 - no rewrite then
        pass


def second_tries(cmd, src, dst, d, broken=False):
    """Other ways for a PDF whose pages Ghostscript could not draw (1.1.1.137): another drawing
    program (pypdfium, where ocrmypdf has it), going on over single bad pages, and a copy of the PDF
    put right by qpdf. Yields (command, description)."""
    if broken:
        # broken pictures (1.1.2.94, Jo's "Musterheft"): only the rewrite helps – the other
        # ways would each run the whole recognition again for nothing
        yield from gs_rewrite(cmd, src, dst, d)
        return
    if has_option('--rasterizer'):
        yield cmd[:-2] + ['--rasterizer', 'pypdfium', src, dst], 'pypdfium'
    if has_option('--continue-on-soft-render-error'):
        yield cmd[:-2] + ['--continue-on-soft-render-error', src, dst], 'soft render errors'
    if shutil.which('qpdf'):
        fixed = os.path.join(d, 'fixed.pdf')
        try:
            r = run(['qpdf', '--decrypt', '--object-streams=disable', src, fixed], timeout=TIMEOUT)
            if r.returncode in (0, 3) and os.path.isfile(fixed):   # 3: repaired with warnings
                yield cmd[:-2] + [fixed, dst], 'repaired by qpdf'
                if has_option('--continue-on-soft-render-error'):
                    yield cmd[:-2] + ['--continue-on-soft-render-error', fixed, dst], 'repaired by qpdf, soft render errors'
        except Exception:  # noqa: BLE001 - no repair then
            pass
    yield from gs_rewrite(cmd, src, dst, d)


# ---------------------------------------------------------------- OUT OF MEMORY (service 15, Fundus 1.3.6.26)
# Jo: "the OCR service does not answer". A damaged PDF read from its pictures (read=1) was drawn by ocrmypdf as finely as its finest picture;
# with a tiny, very fine picture on a page that is billions of dots. The kernel ended the whole service, which started again – with the same PDF,
# over and over, and the server's database was in danger, too.
#  1. read=1 wants nothing but the text: the pages are drawn here, grey, at READ_DPI and never above READ_DOTS, READ_PAGES at a time. The
#     memory needed no longer depends on the PDF.
#  2. The programs are what the kernel takes first (run()), the service goes on (OOMPolicy=continue and MemoryMax in fundus_ocr_setup.sh).
#  3. A PDF that ran out of memory is tried once more gently: one core, very large pages left without text. Then it is reported as failed.
#  4. A PDF at work when the service ended without being told to counts as the cause (recover()): gently the next time, given up after CRASHES.
# Test: tests/ocr_memory.py
READ_DPI = 300
READ_DOTS = 40 * 1000 * 1000      # an A3 page at 300 dpi has 17 million
READ_PAGES = 20
GENTLE = ['--skip-big', '100']    # million dots
CRASHES = 2


def oom_kills():
    """How many programs of this service the kernel has ended for want of memory."""
    try:
        with open('/proc/self/cgroup', encoding='ascii') as f:
            path = [x.split(':', 2)[2].strip() for x in f if x.startswith('0::')][0]
        with open('/sys/fs/cgroup' + path + '/memory.events', encoding='ascii') as f:
            return int(dict(x.split() for x in f)['oom_kill'])
    except Exception:  # noqa: BLE001 - an older system: told by the program's end alone
        return 0


def no_memory(res, before):
    t = res.stderr or ''
    return res.returncode != 0 and (res.returncode == -signal.SIGKILL or res.returncode == 137 or oom_kills() > before
                                    or 'MemoryError' in t or 'SIGKILL' in t or 'Cannot allocate memory' in t)


def gentle(cmd):
    """The same with one core and without the very large pages."""
    c = list(cmd)
    c[c.index('--jobs') + 1] = '1'
    return without_big(c, GENTLE)


# ---------------------------------------------------------------- PAGES LEFT OUT (service 18, Fundus 1.3.6.35)
# ocrmypdf leaves pages without text and calls the PDF done all the same: very large ones (--skip-big) and those tesseract took too long for.
# Nobody was told. Now they are named in the job's answer ("missing"), as the unreadable ones of read=1 (EVERY PAGE, rule 3).
#  1. Its note about skipped pages in the plain text does not say why: a page that has text of its own, or is blank, is skipped as well and
#     lacks nothing. So the large ones are taken from what it says while working – with --skip-big it must not be --quiet: without_big() is
#     the only place that sets this option.
#  2. A page that took too long stands in the plain text as "[skipped page]"; with read=1 its part counts as failed and is read page by page.
# Test: tests/ocr_left.py
BIG_RE = re.compile(r'^\s*(\d+)\s*page too big, skipping OCR', re.M)
SLOW_PAGE = '[skipped page]'


def without_big(cmd, option):
    """The command with pages above this size (--skip-big N) left out, and saying which."""
    if not has_option('--skip-big') or '--skip-big' in cmd:
        return list(cmd)
    return [('--no-progress-bar' if x == '--quiet' else x) for x in cmd[:-2]] + option + cmd[-2:]


def left_out(res, text):
    """The pages ocrmypdf left without text. @param text the plain text it wrote beside the PDF"""
    out, page = {int(x) for x in BIG_RE.findall(res.stderr or '')}, 1
    for x in text.split('\f'):
        m = re.fullmatch(r'\[OCR skipped on page\(s\) (?:\d+-)?(\d+)\]', x.strip())
        if x.strip() == SLOW_PAGE:
            out.add(page)
        page = int(m[1]) + 1 if m else page + 1
    return sorted(out)


def read_dpi(src):
    """READ_DPI, less where a page is so large that it would have too many dots."""
    try:
        import pikepdf   # ocrmypdf brings it along
        with pikepdf.open(src) as pdf:
            area = 0.0
            for p in pdf.pages:
                b = [float(x) for x in p.mediabox]
                area = max(area, abs(b[2] - b[0]) * abs(b[3] - b[1]) * float(p.obj.get('/UserUnit', 1)) ** 2 / 5184)   # square inches
        return max(36, min(READ_DPI, int((READ_DOTS / area) ** 0.5))) if area > 0 else READ_DPI
    except Exception:  # noqa: BLE001 - not readable: a size that suits A3, too
        return 200


# ---------------------------------------------------------------- EVERY PAGE (service 17, Fundus 1.3.6.33)
# read=1 of a long PDF: when the time was over, or a later part failed, the pages read so far were kept as if they were all – nobody was told.
#  1. The time (TIMEOUT) is for one turn, not for the PDF: what is read lies beside the job (read_<first>_<last>.txt), the job goes behind the
#     others and is taken up where it stopped, also after a restart. Fundus hears "running" until all pages are read.
#  2. A part that fails is read page by page, so one bad page does not take its neighbours along. A part too slow for a whole turn: in
#     smaller parts. Every turn gets at least one part or page behind it, or makes the parts smaller – so there is an end.
#  3. A page that cannot be read at all is named: "missing" in the job's answer. Fundus shows it.
#  4. When not one of the first READ_PAGES pages can be read this way, the ways of before service 15 are tried.
# Test: tests/ocr_pages.py
READ_SLOW = 5                     # pages at a time when READ_PAGES were too many for one turn
READ_PAGE_TIME = 600              # seconds for a single page, drawn at a limited size


def pages_done(d):
    """What lies there: {first: (last, the text, None when it could not be read)}"""
    out = {}
    for x in os.listdir(d):
        m = re.fullmatch(r'read_(\d+)_(\d+)\.(txt|miss)', x)
        if m:
            out[int(m[1])] = (int(m[2]), read_text(os.path.join(d, x)) if m[3] == 'txt' else None)
    return out


def pages_clear(d):
    for x in os.listdir(d):
        if x.startswith('read_'):
            os.remove(os.path.join(d, x))


def pages_note(d, first, last, text):
    path = os.path.join(d, 'read_%d_%d.%s' % (first, last, 'miss' if text is None else 'txt'))
    with open(path + '.new', 'w', encoding='utf-8') as f:
        f.write(text or '')
    os.replace(path + '.new', path)


def next_part(done, total, by):
    """The next pages to read: (first, last), None when all are. total 0: not known, all at once as (1, 0)."""
    p = 1
    while p in done:
        p = max(p, done[p][0]) + 1
    if total <= 0:
        return (1, 0) if not done else None
    if p > total:
        return None
    return p, min([total, p + by - 1] + [x - 1 for x in done if x > p])


def read_part(cmd, gs, inside, flat, dpi, first, last, d, st, total, end):
    """Draws these pages and reads them. @return a result as of run(); the text lies in part.txt then"""
    part, out = (os.path.join(d, x) for x in ('part.txt', 'part.pdf'))
    for x in (flat, part):
        if os.path.exists(x):
            os.remove(x)
    res = run([gs, '-q', '-dNOPAUSE', '-dBATCH', '-dSAFER', '-sDEVICE=pdfimage8', '-r%d' % dpi, '-dFirstPage=%d' % first]
              + (['-dLastPage=%d' % last] if last else []) + ['-o', flat, inside], timeout=max(1, end - time.time()))
    if res.returncode != 0 or not os.path.isfile(flat) or os.path.getsize(flat) == 0:
        res.returncode = res.returncode or 2
        return res
    c = list(cmd[:-2])
    c[c.index('--sidecar') + 1] = part
    c += (['--optimize', '0'] if has_option('--optimize') else []) + [flat, out]
    before = oom_kills()
    res = run(c, timeout=max(1, end - time.time()))
    if no_memory(res, before):
        res = run(gentle(c), timeout=max(1, end - time.time()))
    if res.returncode != 0 and read_text(part).strip():
        res.returncode = 0   # the text is there; what was wrong with the PDF nobody keeps does not matter
    if res.returncode == 0 and left_out(res, read_text(part)):
        res.returncode, res.stderr = 124, 'took too long'   # PAGES LEFT OUT, rule 2
    if res.returncode == 0 and total <= RETRY_MAX_PAGES:
        turned = turned_tries(c, flat, out, part, d)
        if turned is not None:
            st['how'] = 'turned by %d°' % turned
    return res


def read_pages(cmd, src, side, d, st):
    """read=1: the text of all pages from their pictures, as far as one turn goes (EVERY PAGE).
    @return (a result as of run() – None: no Ghostscript here –, whether pages are left for another turn)"""
    gs = shutil.which('gs')
    if not gs:
        return None, False
    t, inside = gs_place(src)
    flat = os.path.join(t, 'flat.pdf')
    dpi, total = read_dpi(src), page_count(src)
    end, slowest, did = time.time() + TIMEOUT, 60, 0
    while True:
        done = pages_done(d)
        by = st.get('read_by', READ_PAGES)
        part = next_part(done, total, by)
        if part is None:
            break
        first, last = part
        if first <= st.get('read_single', 0):
            last = first
        alone = first == last
        if did and end - time.time() < slowest:
            return None, True
        began = time.time()
        try:
            res = read_part(cmd, gs, inside, flat, dpi, first, last, d, st, total, min(end, began + READ_PAGE_TIME) if alone else end)
        except subprocess.TimeoutExpired:
            clean_tmp()
            if did and not (alone and time.time() - began >= READ_PAGE_TIME):
                return None, True   # the turn was over; next time it has a whole one
            if not alone:
                if not last:
                    raise
                st['read_by'] = READ_SLOW if by > READ_SLOW else 1
                return None, True
            res = subprocess.CompletedProcess([], 124, '', 'too slow')
        clean_tmp()
        if res.returncode == 0:
            pages_note(d, first, last, read_text(os.path.join(d, 'part.txt')))
        else:
            why = ' '.join((res.stderr or res.stdout or '').split())[:300]
            log('page%s of a PDF could not be drawn or read (%s): %s' % (' %d' % first if alone else 's %d-%d' % (first, last), res.returncode, why))
            if not alone:
                if not last:
                    return res, False
                st['read_single'] = last
                continue
            pages_note(d, first, last, None)
            done = pages_done(d)
            if len(done) >= min(total, READ_PAGES) and all(x[1] is None for x in done.values()):
                pages_clear(d)
                return res, False   # nothing at all: the ways of before may still help
        did += 1
        slowest = max(slowest, time.time() - began)
    with open(side, 'w', encoding='utf-8') as f:
        f.write('\f'.join((done[x][1] or '').strip('\f') for x in sorted(done)))
    st['missing'] = [x for x in sorted(done) if done[x][1] is None]
    return subprocess.CompletedProcess([], 0, '', ''), False


# ---------------------------------------------------------------- pages lying sideways (Fundus 1.2.6.53)
# Jo: a page scanned at 90° was recognised as it lay – nonsense text ("esuahny] 12345 ‘Tnemu").
# ocrmypdf turns such pages with --rotate-pages, but its default certainty (14) is too high for a small
# form on a mostly white page (10 there); 5 turns it. A result that is still nonsense – few real words – is
# tried again turned by 90°, 180° and 270°, the best kept.

ROTATE_THRESHOLD = '5'
GARBLED = 0.3                 # below this share of real words a text is nonsense
RETRY_MAX_PAGES = 10          # documents up to this length are tried turned


def has_osd():
    if 'osd' not in _help:
        try:
            out = run(['tesseract', '--list-langs'])
            _help['osd'] = 'osd' in (out.stdout or out.stderr).split()
        except Exception:  # noqa: BLE001
            _help['osd'] = False
    return _help['osd']


_words = {}


def words():
    """The words of MiniMark's German and English dictionaries (copied next to the service by the setup)."""
    if 'set' not in _words:
        w = set()
        d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'words')
        for name in ('de.dic', 'en.dic'):
            try:
                with open(os.path.join(d, name), encoding='utf-8', errors='ignore') as f:
                    next(f, None)
                    for line in f:
                        x = line.split('/', 1)[0].strip().lower()
                        if len(x) >= 3 and x.isalpha():
                            w.add(x)
            except OSError:
                pass
        _words['set'] = w
    return _words['set']


TOKEN_RE = re.compile(r'\S+')
LETTER_RE = re.compile(r'[^\W\d_]')
WORD_RE = re.compile(r'[^\W\d_]+[.,:;!?)]?')


def quality(text):
    """Share of real words among the text's words of three letters or more; None: too little to judge or no
    word list. Nonsense from a page read sideways gives about 0.07, a real text 0.6–0.85."""
    r = judge(text)
    return None if r is None else r[0]


def judge(text):
    """(share of real words, number of real words) – or None (see quality)."""
    w = words()
    if not w:
        return None
    toks = [t for t in TOKEN_RE.findall(text[:20000]) if LETTER_RE.search(t) and len(re.sub(r'[\W\d_]', '', t)) >= 3]
    if len(toks) < 12:
        return None
    known = 0
    for t in toks:
        t = t.strip('"\'„“‚‘(')
        if not WORD_RE.fullmatch(t):
            continue
        x = re.sub(r'[^\w]', '', t).lower()
        if x in w or any(x[:n] in w for n in range(len(x) - 1, 3, -1)):
            known += 1
    return known / len(toks), known


def read_text(path):
    try:
        with open(path, encoding='utf-8', errors='ignore') as f:
            return f.read()
    except OSError:
        return ''


def page_count(path):
    try:
        r = run(['qpdf', '--show-npages', path], timeout=60)
        return int((r.stdout or '0').strip() or 0)
    except Exception:  # noqa: BLE001 - qpdf is not there
        pass
    try:
        import pikepdf
        with pikepdf.open(path) as pdf:
            return len(pdf.pages)
    except Exception:  # noqa: BLE001
        return 0


def turned_tries(cmd, src, dst, side, d):
    """The text was nonsense: the PDF turned by 90°, 180°, 270° and recognised again; the best result replaces
    dst and side when it is clearly better. Only when every page was recognised (no page kept its own text –
    those would be turned too) and the document is short. @return the angle used, or None."""
    text = read_text(side)
    j0 = judge(text)
    if j0 is None or j0[0] >= GARBLED or 'OCR skipped on page' in text or not shutil.which('qpdf'):
        return None
    q0 = j0[0]
    if page_count(src) > RETRY_MAX_PAGES:
        return None
    base = [x for x in cmd[:-2] if x not in ('--rotate-pages', '--rotate-pages-threshold', ROTATE_THRESHOLD)]
    i = base.index('--sidecar') if '--sidecar' in base else -1
    # the most real words wins, not the highest share: a page turned the wrong way can still be read in part
    # (tesseract reads some vertical lines) – fewer words then, and the page would show sideways
    best = (q0, None, j0[1])
    for angle in (90, 180, 270):
        rsrc, rdst, rside = (os.path.join(d, 'turned_%d.%s' % (angle, x)) for x in ('in.pdf', 'out.pdf', 'txt'))
        try:
            if run(['qpdf', src, '--rotate=+%d' % angle, rsrc], timeout=TIMEOUT).returncode not in (0, 3):
                continue
            c = list(base)
            if i >= 0:
                c[i + 1] = rside
            res = run(c + [rsrc, rdst], timeout=TIMEOUT)
            j = judge(read_text(rside)) if res.returncode == 0 and os.path.isfile(rdst) else None
            if j is not None and j[0] >= GARBLED and (best[1] is None or j[1] > best[2]):
                best = (j[0], angle, j[1])
        except Exception:  # noqa: BLE001 - this angle not then
            pass
    if best[1] is not None and best[0] >= GARBLED and best[0] > q0 + 0.15:
        a = best[1]
        os.replace(os.path.join(d, 'turned_%d.out.pdf' % a), dst)
        os.replace(os.path.join(d, 'turned_%d.txt' % a), side)
        return a
    return None


def info():
    # asked by the admin page; the answer is kept for a minute (the self-test always as it is now)
    if _cache['info'] is not None and time.time() - _cache['t'] < 60:
        return dict(_cache['info'], selftest=SELFTEST)
    try:
        version = run([OCR_BIN, '--version']).stdout.strip().splitlines()[0]
    except Exception:  # noqa: BLE001 - reported as "no ocrmypdf"
        version = ''
    try:
        out = run(['tesseract', '--list-langs'])
        lines = (out.stdout or out.stderr).splitlines()
        langs = sorted(x.strip() for x in lines[1:] if x.strip() and x.strip() not in ('osd', 'equ'))
    except Exception:  # noqa: BLE001
        langs = []
    try:
        ff = run([FFMPEG, '-hide_banner', '-version']).stdout.strip().splitlines()[0]
    except Exception:  # noqa: BLE001 - reported as "no ffmpeg"
        ff = ''
    _cache['info'] = {'service': SERVICE, 'ocrmypdf': version, 'langs': langs, 'jobs': int(JOBS), 'osd': has_osd(), 'words': bool(words()), 'ffmpeg': ff}
    _cache['t'] = time.time()
    return dict(_cache['info'], selftest=SELFTEST)


# ---------------------------------------------------------------- self-test (Fundus 1.2.2.5)
# At every start one small PDF goes the whole way (Ghostscript, tesseract, ocrmypdf) in exactly the
# service's surroundings, before any user's PDF. In 1.2.0.2 Ghostscript could not write where the
# service let it, and every PDF failed for hours unnoticed; now Fundus shows the reason on its admin
# page within a minute and sends no PDFs until the service works again.

SELFTEST = {'state': 'pending'}


def log(msg):
    print('fundus-ocr: ' + msg, file=sys.stderr, flush=True)   # into the journal (journalctl -u fundus-ocr)
SELFTEST_PS = '/Helvetica findfont 48 scalefont setfont 72 600 moveto (Fundus self test) show showpage'


def selftest():
    global SELFTEST
    t0 = time.time()
    d = tempfile.mkdtemp(prefix='fundus-selftest-')
    try:
        src, out = os.path.join(d, 'in.pdf'), os.path.join(d, 'out.pdf')
        r = run(['gs', '-q', '-dSAFER', '-sDEVICE=pdfwrite', '-o', src, '-c', SELFTEST_PS], timeout=60)
        if r.returncode != 0 or not os.path.exists(src):
            raise RuntimeError('Ghostscript: ' + ' '.join((r.stderr or r.stdout or '').strip().splitlines()[-2:])[:300])
        r = run([OCR_BIN, '--force-ocr', '-l', 'eng', src, out], timeout=300)
        if r.returncode != 0 or not os.path.exists(out) or os.path.getsize(out) == 0:
            raise RuntimeError('ocrmypdf: ' + ' '.join((r.stderr or '').strip().splitlines()[-2:])[:300])
        SELFTEST = {'state': 'ok', 't': int(time.time()), 'secs': round(time.time() - t0, 1)}
        log('self-test ok (%.1f s)' % (time.time() - t0))
    except Exception as e:  # noqa: BLE001 - every reason is reported
        SELFTEST = {'state': 'failed', 't': int(time.time()), 'detail': str(e)[:400]}
        log('SELF-TEST FAILED: ' + str(e)[:400])
    finally:
        shutil.rmtree(d, ignore_errors=True)
        clean_tmp()


def start_worker():
    """The self-test first, then the PDFs: a broken service takes no user's PDF."""
    selftest()
    worker()


# ---------------------------------------------------------------- jobs on disk

def job_dir(jid):
    return os.path.join(WORK, jid)


def read_state(jid):
    try:
        with open(os.path.join(job_dir(jid), 'state.json'), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_state(jid, st):
    path = os.path.join(job_dir(jid), 'state.json')
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(st, f)
    os.replace(tmp, path)


def all_jobs():
    try:
        names = os.listdir(WORK)
    except OSError:
        return []
    out = []
    for jid in names:
        st = read_state(jid)
        if st is not None:
            out.append((jid, st))
    return out


SERVED = {}   # who -> when their last PDF was started (users take turns)


def pick(waiting):
    """Next job: the user whose last PDF started longest ago, their oldest PDF first
    (Fundus 1.1.1.123). Jobs without a user (older Fundus) count as one user."""
    oldest = {}
    for t, jid, st in waiting:
        who = st.get('who', '')
        if who not in oldest or t < oldest[who][0]:
            oldest[who] = (t, jid, st)
    who = min(oldest, key=lambda w: (SERVED.get(w, 0), oldest[w][0]))
    SERVED[who] = time.time()
    return oldest[who]


def worker():
    """One PDF after the other; the users take turns, each user's oldest first."""
    while True:
        wake.wait(30)
        wake.clear()
        while True:
            with lock:
                waiting = [(st.get('t', 0), jid, st) for jid, st in all_jobs() if st.get('state') == 'queued']
                if not waiting:
                    break
                _, jid, st = pick(waiting)
                st['state'] = 'running'
                st['started'] = time.time()
                write_state(jid, st)
            d = job_dir(jid)
            src = os.path.join(d, 'in.pdf')
            dst = os.path.join(d, 'out.pdf')
            side = os.path.join(d, 'out.txt')
            # the recognised text also as plain text (1.1.2.92): Fundus checks and indexes big results by it
            # without opening a PDF its reader cannot hold
            # redo (1.2.6.53): an earlier recognition gave nonsense – its text layer is replaced, other text stays
            mode = ('--redo-ocr' if has_option('--redo-ocr') else '--force-ocr') if st.get('redo') else '--skip-text'
            if st.get('read'):
                # only the text is wanted, the PDF stays as it is (Fundus 1.3.6.20): all pages from their picture, whatever text is inside
                mode = '--force-ocr'
            cmd = [OCR_BIN, mode, '-l', st['lang'], '--output-type', 'pdf', '--jobs', JOBS, '--quiet', '--sidecar', side]
            if st.get('oversample'):
                cmd += ['--oversample', str(st['oversample'])]   # recognised larger; the pictures in the PDF stay
            if has_option('--rotate-pages') and has_osd():
                # pages lying sideways or upside down turned upright first (1.2.6.53)
                cmd += ['--rotate-pages', '--rotate-pages-threshold', ROTATE_THRESHOLD]
            if st.get('read') and has_option('--invalidate-digital-signatures'):
                cmd += ['--invalidate-digital-signatures']   # of the copy that is thrown away
            cmd += [src, dst]
            if st.get('gentle'):
                cmd = gentle(cmd)
            read = more = False
            try:
                before = oom_kills()
                res = None
                if st.get('read'):
                    res, more = read_pages(cmd, src, side, d, st)
                    read = res is not None and res.returncode == 0
                if not read and not more:
                    if st.get('read'):
                        cmd = gentle(cmd)   # as before 15, but never again without a limit
                    res = run(cmd, timeout=TIMEOUT)
                    if no_memory(res, before):
                        clean_tmp()
                        before = oom_kills()
                        res = run(gentle(cmd), timeout=TIMEOUT)
                        if no_memory(res, before):
                            raise MemoryError
                        if res.returncode == 0:
                            st['how'] = 'with little memory; very large pages left without text'
                if not more and res.returncode != 0 and too_big(res) and has_option('--skip-big'):
                    # the other pages get their text; pages above 250 megapixels stay as they are
                    res2 = run(without_big(cmd, ['--skip-big', '250']), timeout=TIMEOUT)
                    if res2.returncode == 0 and os.path.isfile(dst):
                        st['how'] = 'very large pages left without text'
                    res = res2
                if not more and res.returncode != 0 and (render_failed(res) or broken_input(res)):
                    for alt, how in second_tries(cmd, src, dst, d, broken=broken_input(res) and not render_failed(res)):
                        res2 = run(alt, timeout=TIMEOUT)
                        if res2.returncode == 0 and os.path.isfile(dst):
                            res = res2
                            st['how'] = how   # which way worked, for the log
                            break
                if more:
                    st.update(state='queued', t=time.time(), on=True)   # behind the others, then on from where it stopped
                elif read:
                    st.update(state='done')
                elif res.returncode == 0 and os.path.isfile(dst):
                    st['missing'] = left_out(res, read_text(side))
                    try:
                        turned = turned_tries(cmd, src, dst, side, d)
                        if turned is not None:
                            st['how'] = ((st.get('how') + '; ') if st.get('how') else '') + 'turned by %d°' % turned
                    except Exception:  # noqa: BLE001 - the first result stays
                        pass
                    st.update(state='done')
                else:
                    detail = ' '.join((res.stderr or '').strip().splitlines()[-3:])[:400]
                    st.update(state='failed', error=EXIT_NAMES.get(res.returncode, 'failed'), code=res.returncode, detail=detail)
            except subprocess.TimeoutExpired:
                st.update(state='failed', error='timeout')
            except MemoryError:
                st.update(state='failed', error='memory', detail='this PDF needs more memory than the server has')
            except Exception as e:  # noqa: BLE001 - reported to Fundus
                st.update(state='failed', error='failed', detail=str(e)[:400])
            st['t_done'] = time.time()
            clean_tmp()   # whatever the programs left, also after a timeout
            clean_gs()
            with lock:
                if not more:
                    pages_clear(d)
                for f in ((() if more else (src,)) + (os.path.join(d, 'fixed.pdf'), os.path.join(d, 'part.pdf'), os.path.join(d, 'part.txt'))
                          + tuple(os.path.join(d, 'turned_%d.%s' % (a, x)) for a in (90, 180, 270) for x in ('in.pdf', 'out.pdf', 'txt'))):
                    try:
                        os.remove(f)
                    except OSError:
                        pass
                cur = read_state(jid)
                if cur is not None and cur.get('forget'):
                    shutil.rmtree(d, ignore_errors=True)   # Fundus gave it up meanwhile
                elif os.path.isdir(d):
                    write_state(jid, st)
        tidy()


def tidy():
    """Results nobody fetched for a day are removed."""
    now = time.time()
    with lock:
        for jid, st in all_jobs():
            if st.get('state') in ('done', 'failed') and now - st.get('t_done', now) > FORGET_AFTER:
                shutil.rmtree(job_dir(jid), ignore_errors=True)


def recover():
    """After a restart: a job that was running starts again; what killed programs left is removed.
    Did the service end without being told to, that job counts as the cause (OUT OF MEMORY, rule 4)."""
    os.makedirs(WORK, mode=0o700, exist_ok=True)
    told = os.path.exists(os.path.join(WORK, 'stopped'))
    try:
        os.remove(os.path.join(WORK, 'stopped'))
    except OSError:
        pass
    clean_tmp()   # ocrmypdf's own temp folders of a run that was killed
    clean_gs()
    with lock:
        for name in os.listdir(WORK):
            if name.startswith('still-'):
                shutil.rmtree(os.path.join(WORK, name), ignore_errors=True)   # a still cut off by a restart
        for jid, st in all_jobs():
            shutil.rmtree(os.path.join(job_dir(jid), 'tmp'), ignore_errors=True)   # 1.2.0.2 .. 1.2.2.2 only
            if st.get('state') == 'running':
                st['state'] = 'queued'
                if not told:
                    st['crashes'] = st.get('crashes', 0) + 1
                    st['gentle'] = True
                    st['t'] = time.time()   # behind the others: they get their turn first
                    if st['crashes'] >= CRASHES:
                        st.update(state='failed', error='memory', t_done=time.time(), detail='the OCR service ended twice while working on this PDF')
                    log('ended while working on job %s – %s' % (jid, 'given up' if st['state'] == 'failed' else 'tried once more, gently'))
                write_state(jid, st)


# ---------------------------------------------------------------- video stills (Fundus 1.2.7.83)
# Jo: videos showed only a "VID" badge in Fundus' lists – Nextcloud makes video previews with ffmpeg, which a
# Nextcloud snap does not have. The server has it, so this service makes them. Fundus sends only the start
# and the end of a video (where an MP4/MOV keeps its index): they are put at their places in a file of the
# video's full size with nothing in between, and ffmpeg takes the first picture from the start. If that is
# not enough, Fundus sends the whole video.
# NOT SIMPLY THE FIRST PICTURE (service 13, Fundus 1.3.4.0, Jo: the preview of a video "vanished" after some minutes):
# many videos begin with a black one, or fade in – his from WhatsApp has exactly one black picture, then the scene. So
# a picture of (nearly) one colour is passed over and the next moment of STILL_AT is tried; when all are, the clearest
# one is taken. White is the same fault: "Nextcloud intro.mp4", which every new Nextcloud has, begins with a white one.
# Only the first seconds are looked at: of a big video no more is here (the parts sent).

stills = threading.Semaphore(2)   # two at a time; each takes a second or so


def make_still(src, dst):
    """The first picture of a video as a JPEG (its longer side STILL_SIDE, turned as the camera meant it).
 – the first one that shows something.
    @return '' or why not"""
    best, most = '', -1
    for at in STILL_AT:
        why = still_at(src, dst, at)
        if why and at == 0:
            return why          # not even the beginning can be read: Fundus sends the whole video
        if why:
            continue            # the video is shorter, or this part was not sent
        c = contrast(dst)
        if c >= STILL_CLEAR:
            return ''
        if c > most:            # nearly plain, or still fading in: the clearest of them, when none is clear
            best, most = dst + '.best', c
            os.replace(dst, best)
    os.replace(best, dst)
    return ''


STILL_AT = (0, 0.3, 1, 2, 4, 8)     # seconds
STILL_CLEAR = 60                    # contrast (0 … 255) from which a picture is taken without looking further


def contrast(jpg):
    """How much there is on a picture: shrunk to 16 x 16, the brightest spot minus the darkest. Black, white or a plain
    colour gives nearly 0 – noise and JPEG blocks are gone at that size. Not to be measured: as clear."""
    try:
        r = subprocess.run([FFMPEG, '-v', 'error', '-nostdin', '-i', jpg, '-vf', 'scale=16:16:flags=area,format=gray', '-f', 'rawvideo', '-'],
                           stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30, check=False)
    except (OSError, subprocess.SubprocessError):
        return 255
    return max(r.stdout) - min(r.stdout) if len(r.stdout) == 256 else 255


def still_at(src, dst, at):
    """The picture at this second. @return '' or why not"""
    try:
        os.unlink(dst)
    except OSError:
        pass
    vf = "scale='if(gt(iw,ih),%d,-2)':'if(gt(iw,ih),-2,%d)'" % (STILL_SIDE, STILL_SIDE)
    try:
        # CPU only, no -hwaccel (insta360viewer: its transcoder keeps the GPU; VAAPI ignores nice)
        r = run([FFMPEG, '-v', 'error', '-nostdin', '-threads', '2'] + (['-ss', str(at)] if at else []) + ['-i', src, '-map', '0:v:0', '-frames:v', '1', '-vf', vf,
                 '-q:v', '4', '-f', 'image2', '-y', dst], timeout=120)
    except subprocess.TimeoutExpired:
        return 'timeout'
    except FileNotFoundError:
        return 'no ffmpeg'
    if r.returncode != 0 or not os.path.isfile(dst) or os.path.getsize(dst) < 100:
        return ' '.join((r.stderr or '').strip().splitlines()[-2:])[:300] or 'no picture'
    return ''


# ---------------------------------------------------------------- web side

class Handler(BaseHTTPRequestHandler):
    server_version = 'FundusOCR/' + SERVICE

    def log_message(self, fmt, *args):   # quiet: systemd's journal gets only errors
        pass

    def send_json(self, status, data):
        body = json.dumps(data).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorised(self):
        key = the_key()
        given = self.headers.get('X-Fundus-Key', '')
        if key == '' or not hmac.compare_digest(given.encode('utf-8'), key.encode('utf-8')):
            self.send_json(403, {'error': 'forbidden'})
            return False
        return True

    def job_of(self, path):
        parts = path.strip('/').split('/')
        if len(parts) < 2 or parts[0] != 'jobs' or not ID_RE.match(parts[1]):
            return None, None
        return parts[1], (parts[2] if len(parts) > 2 else '')

    def do_GET(self):  # noqa: N802
        path = urlparse(self.path).path
        if not self.authorised():
            return
        if path == '/info':
            self.send_json(200, info())
            return
        jid, rest = self.job_of(path)
        st = read_state(jid) if jid else None
        if st is None:
            self.send_json(404, {'error': 'not_found'})
            return
        if rest == '':
            out = {k: st.get(k) for k in ('state', 'error', 'code', 'detail')}
            if st.get('missing') is not None:
                out['missing'] = st['missing']
            if st.get('state') == 'queued' and st.get('on'):
                out['state'] = 'running'   # begun: Fundus must not take it back for another user's PDF
            if st.get('started') and st.get('t_done'):
                out['secs'] = round(st['t_done'] - st['started'], 2)   # how long ocrmypdf worked on it (1.1.1.88)
            self.send_json(200, out)
            return
        if rest == 'text':
            # the recognised text (1.1.2.92), as long as the job is there
            side = os.path.join(job_dir(jid), 'out.txt')
            if st.get('state') != 'done' or not os.path.isfile(side):
                self.send_json(404, {'error': 'not_ready'})
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Content-Length', str(os.path.getsize(side)))
            self.end_headers()
            with open(side, 'rb') as f:
                shutil.copyfileobj(f, self.wfile, 1 << 20)
            return
        out = os.path.join(job_dir(jid), 'out.pdf')
        if rest != 'pdf' or st.get('state') != 'done' or not os.path.isfile(out):
            self.send_json(404, {'error': 'not_ready'})
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/pdf')
        self.send_header('Content-Length', str(os.path.getsize(out)))
        self.end_headers()
        with open(out, 'rb') as f:
            shutil.copyfileobj(f, self.wfile, 1 << 20)

    def do_DELETE(self):  # noqa: N802
        if not self.authorised():
            return
        jid, _ = self.job_of(urlparse(self.path).path)
        if jid is None:
            self.send_json(404, {'error': 'not_found'})
            return
        with lock:
            st = read_state(jid)
            if st is not None and st.get('state') == 'running':
                st['forget'] = True    # removed when ocrmypdf is done with it
                write_state(jid, st)
            else:
                shutil.rmtree(job_dir(jid), ignore_errors=True)
        self.send_json(200, {'ok': True})

    def still(self, url):
        q = parse_qs(url.query)
        try:
            total = int((q.get('size') or ['0'])[0])
            head = int((q.get('head') or ['0'])[0])
            size = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            total = head = size = 0
        if size <= 0 or total <= 0 or not 0 < head <= size <= total or (size < total and size > 128 * 1024 * 1024):
            self.send_json(400, {'error': 'size'})
            return
        if total > STILL_MAX:
            self.send_json(413, {'error': 'too_large'})
            return
        os.makedirs(WORK, mode=0o700, exist_ok=True)
        d = tempfile.mkdtemp(prefix='still-', dir=WORK)   # on the disk: a whole video does not fit a RAM disk
        try:
            src, dst = os.path.join(d, 'in.video'), os.path.join(d, 'out.jpg')
            left = size
            with open(src, 'wb') as f:
                f.truncate(total)                          # the parts not sent stay empty (no room taken)
                for part, at in ((head, 0), (size - head, total - (size - head))):
                    f.seek(at)                             # the start, then the end of the video
                    while part > 0:
                        chunk = self.rfile.read(min(part, 1 << 20))
                        if not chunk:
                            break
                        f.write(chunk)
                        part -= len(chunk)
                        left -= len(chunk)
                    if part > 0:
                        break
            if left > 0:
                self.send_json(400, {'error': 'incomplete'})
                return
            with stills:
                why = make_still(src, dst)
            if why:
                self.send_json(422, {'error': 'no_picture', 'detail': why})
                return
            with open(dst, 'rb') as f:
                jpg = f.read()
            self.send_response(200)
            self.send_header('Content-Type', 'image/jpeg')
            self.send_header('Content-Length', str(len(jpg)))
            self.end_headers()
            self.wfile.write(jpg)
        finally:
            shutil.rmtree(d, ignore_errors=True)

    def do_POST(self):  # noqa: N802
        url = urlparse(self.path)
        if url.path == '/still':
            if self.authorised():
                self.still(url)
            return
        if url.path != '/jobs':
            self.send_json(404, {'error': 'not_found'})
            return
        if not self.authorised():
            return
        lang = (parse_qs(url.query).get('lang') or ['eng'])[0].strip().replace(' ', '+')   # an unencoded '+' arrives as a space
        have = info()['langs']
        if not LANG_RE.match(lang) or any(x not in have for x in lang.split('+')):
            self.send_json(400, {'error': 'language', 'detail': lang})
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            size = 0
        if size <= 0:
            self.send_json(411, {'error': 'length_required'})
            return
        if size > MAX_BYTES:
            self.send_json(413, {'error': 'too_large'})
            return
        with lock:
            busy = sum(1 for _, st in all_jobs() if st.get('state') in ('queued', 'running'))
        if busy >= MAX_WAITING:
            self.send_json(429, {'error': 'busy'})
            return
        jid = secrets.token_urlsafe(16)
        d = job_dir(jid)
        os.makedirs(d, mode=0o700)
        src = os.path.join(d, 'in.pdf')
        left = size
        with open(src, 'wb') as f:
            while left > 0:
                chunk = self.rfile.read(min(left, 1 << 20))
                if not chunk:
                    break
                f.write(chunk)
                left -= len(chunk)
        with open(src, 'rb') as f:
            head = f.read(1024)
        if left > 0 or head.find(b'%PDF') < 0:
            shutil.rmtree(d, ignore_errors=True)
            self.send_json(400 if left > 0 else 415, {'error': 'incomplete' if left > 0 else 'not_pdf'})
            return
        try:
            over = int((parse_qs(url.query).get('oversample') or ['0'])[0])
        except ValueError:
            over = 0
        over = over if 150 <= over <= 600 else 0
        who = (parse_qs(url.query).get('who') or [''])[0]
        who = who if re.fullmatch(r'[0-9a-f]{1,32}', who) else ''
        with lock:
            redo = (parse_qs(url.query).get('redo') or [''])[0] == '1'   # 1.2.6.53
            write_state(jid, {'state': 'queued', 'lang': lang, 'oversample': over, 'who': who, 'redo': redo, 'read': (parse_qs(url.query).get('read') or [''])[0] == '1', 't': time.time()})
        wake.set()
        self.send_json(202, {'id': jid})


def stopping(*_):
    """Told to end (an update, a shutdown): the PDF at work is not to blame."""
    try:
        with open(os.path.join(WORK, 'stopped'), 'w', encoding='ascii'):
            pass
    except OSError:
        pass
    os._exit(0)


def main():
    if the_key() == '':
        raise SystemExit('fundus-ocr: no key (' + KEYFILE + ')')
    recover()
    signal.signal(signal.SIGTERM, stopping)
    threading.Thread(target=start_worker, daemon=True).start()
    wake.set()
    ThreadingHTTPServer((BIND, PORT), Handler).serve_forever()


if __name__ == '__main__':
    main()
