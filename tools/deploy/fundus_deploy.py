#!/usr/bin/env python3
"""
Fundus deploy service (remote build, 1.1.1.108) – runs on the Nextcloud server as root.

Every minute it fetches the deploy repository (read-only deploy key; only connections out,
nothing is opened in). When the repository holds a version of Fundus that is not installed, it asks
on the iPhone via notify (Jo's own push service, ntfy-compatible JSON): a message "Update <old> -> <new>"
with the changes and a button "Update & Install". The button posts "install <version> <code>" to a
second topic, which this service polls; with the right version and code it checks the installer's
SHA-256 against manifest.json and runs it at once. The result comes back as a message.
Standard library only. Since 12 only notify is used (ntfy.sh dropped, Jo); NOTIFY_URL is the server.
A message that cannot be sent (connection reset, server away) is not lost (8): it is tried again
after 10 s, then kept in pending_notify.json and sent after 1 minute and then every 5 minutes, in order.

REMINDERS (13, Jo: the message had vanished because he cleared the history in notify just as it came, and with only the phone at hand
there was no other way to the update): a version offered but not installed is offered again after 5 minutes and then once a day, with
the same button. Any of these messages installs it (one code per version). No reminder while a message still waits for notify, and
none once the version is installed, by whatever way. After a tap that failed the next one comes a day later, not after 5 minutes:
"installation failed" has said it already. REMIND_AFTER and REMIND_EVERY (seconds) in the config, 0 turns them off.
Test: tests/deploy_notify.py

Parallel way (10): on the server, `sudo fundus-update` does the same as the
button – fetches the repository, checks the installer and installs; it shows the progress in the
terminal and sends the usual messages. `sudo fundus-update --check` only says what is waiting.
The command is put in /usr/local/sbin by the service when it starts.

Configuration: /etc/fundus-deploy/config (KEY=value), written by fundus_deploy_setup.sh.
State: /var/lib/fundus-deploy/ (repository clone, state.json). Log: journalctl -u fundus-deploy
"""
import glob
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

CONF_FILE = os.environ.get('FUNDUS_DEPLOY_CONF', '/etc/fundus-deploy/config')
STATE_DIR = os.environ.get('FUNDUS_DEPLOY_STATE', '/var/lib/fundus-deploy')
VERSION = '13'
CONF = None


def log(msg):
    print(time.strftime('%Y-%m-%d %H:%M:%S'), msg, flush=True)


def conf():
    c = {'BRANCH': 'deploy', 'NOTIFY_URL': '',
         'FETCH_EVERY': '60', 'POLL_EVERY': '15', 'REMIND_AFTER': '300', 'REMIND_EVERY': '86400',
         'KEY': '/etc/fundus-deploy/deploy_key', 'INSTALL_ARGS': ''}
    with open(CONF_FILE, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                c[k.strip()] = v.strip().strip('"\'')
    for k in ('REPO', 'TOPIC', 'CONFIRM', 'NOTIFY_URL'):
        if not c.get(k):
            raise SystemExit('config: ' + k + ' missing in ' + CONF_FILE)
    return c


def load_state():
    try:
        with open(os.path.join(STATE_DIR, 'state.json'), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}


def save_state(s):
    p = os.path.join(STATE_DIR, 'state.json')
    with open(p + '.part', 'w', encoding='utf-8') as f:
        json.dump(s, f)
    os.replace(p + '.part', p)


def git(c, *args):
    env = dict(os.environ, GIT_SSH_COMMAND='ssh -i ' + c['KEY'] + ' -o IdentitiesOnly=yes -o BatchMode=yes '
               '-o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=' + os.path.join(STATE_DIR, 'known_hosts'),
               GIT_TERMINAL_PROMPT='0')
    return subprocess.run(['git', *args], cwd=os.path.join(STATE_DIR, 'repo'), env=env,
                          capture_output=True, text=True, timeout=300)


def fetch(c):
    """The newest manifest from the repository, or None."""
    repo = os.path.join(STATE_DIR, 'repo')
    if not os.path.isdir(os.path.join(repo, '.git')):
        os.makedirs(repo, exist_ok=True)
        git(c, 'init', '-q')
        git(c, 'remote', 'add', 'origin', c['REPO'])
    r = git(c, 'fetch', '-q', '--depth', '1', 'origin', c['BRANCH'])
    if r.returncode != 0:
        log('fetch failed: ' + (r.stderr or r.stdout).strip()[:300])
        return None
    git(c, 'reset', '-q', '--hard', 'FETCH_HEAD')
    try:
        with open(os.path.join(repo, 'manifest.json'), encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        log('manifest unreadable: ' + str(e))
        return None


def docker_container():
    """The Nextcloud container when Nextcloud runs in Docker (1.1.2.74): --docker=NAME in INSTALL_ARGS, else
    Nextcloud All-in-One's container if it runs. '' for a snap or a normal installation."""
    m = re.search(r'--docker=(\S+)', (CONF or {}).get('INSTALL_ARGS', '') or '')
    if m:
        return m.group(1)
    if not shutil.which('docker'):
        return ''
    try:
        r = subprocess.run(['docker', 'inspect', '-f', '{{.State.Running}}', 'nextcloud-aio-nextcloud'],
                           capture_output=True, text=True, timeout=20)
        return 'nextcloud-aio-nextcloud' if r.stdout.strip() == 'true' else ''
    except Exception:
        return ''


def container_file(name, rel):
    """A file of the Fundus app inside the container (custom_apps, else apps), as bytes; None if missing."""
    for base in ('/var/www/html/custom_apps/fundus/', '/var/www/html/apps/fundus/'):
        try:
            r = subprocess.run(['docker', 'exec', name, 'cat', base + rel], capture_output=True, timeout=30)
            if r.returncode == 0:
                return r.stdout
        except Exception:
            pass
    return None


def installed_version():
    """The version of the Fundus in this server's Nextcloud (snap, a normal installation or Docker)."""
    extra = (CONF or {}).get('APPINFO', '')   # another place: APPINFO=/path/to/apps/fundus/appinfo/info.xml
    for pat in ((extra,) if extra else ()) + ('/var/snap/nextcloud/current/nextcloud/extra-apps/fundus/appinfo/info.xml',
                '/snap/nextcloud/current/htdocs/apps/fundus/appinfo/info.xml',
                '/var/www/*/apps/fundus/appinfo/info.xml', '/var/www/*/*/apps/fundus/appinfo/info.xml',
                '/var/www/*/custom_apps/fundus/appinfo/info.xml', '/srv/www/*/apps/fundus/appinfo/info.xml'):
        for p in glob.glob(pat):
            try:
                m = re.search(r'<version>([^<]+)</version>', open(p, encoding='utf-8').read())
                if m:
                    return m.group(1).strip()
            except Exception:
                pass
    dc = docker_container()
    if dc:
        b = container_file(dc, 'appinfo/info.xml')
        m = re.search(r'<version>([^<]+)</version>', b.decode('utf-8', 'replace')) if b else None
        if m:
            return m.group(1).strip()
    return ''


def seq_of(version):
    """The notification's sequence id (7) – no longer sent since 9 (the phone app cannot replace
    messages); kept for the callers."""
    return 'fundus-' + re.sub(r'[^A-Za-z0-9]', '-', str(version))[:50]


PENDING = 'pending.json'
RETRY_AFTER = [60, 300]          # waits for queued messages: 1 minute, then every 5 minutes
MAX_AGE = 2 * 86400              # a message older than two days is no longer worth sending

# Where the messages for the phone go (12, Jo): only notify. An NTFY_URL line left in an older config
# is ignored, and the old ntfy queue (pending.json) is dropped at start. The "Update & Install"
# button posts to the CONFIRM topic on notify.
TARGETS = [('notify', 'NOTIFY_URL', 'pending_notify.json')]


def _targets(c):
    return [t for t in TARGETS if (c.get(t[1]) or '').strip()]


def _pending(name=PENDING):
    try:
        with open(os.path.join(STATE_DIR, name), encoding='utf-8') as f:
            q = json.load(f)
            return q if isinstance(q, list) else []
    except (OSError, ValueError):
        return []


def _save_pending(q, name=PENDING):
    p = os.path.join(STATE_DIR, name)
    if not q:
        try:
            os.remove(p)
        except OSError:
            pass
        return
    with open(p + '.part', 'w', encoding='utf-8') as f:
        json.dump(q, f)
    os.replace(p + '.part', p)


def _post(c, body, key='NOTIFY_URL'):
    req = urllib.request.Request(c[key].rstrip('/'), data=json.dumps(body).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'}, method='POST')
    urllib.request.urlopen(req, timeout=20).read()


def _flush_one(c, target):
    """Sends one service's queued messages, oldest first; stops at the first failure so the order stays (8)."""
    name, key, qfile = target
    q = _pending(qfile)
    if not q:
        return True
    now = time.time()
    if now < q[0].get('next', 0):
        return False
    while q:
        m = q[0]
        if now - m.get('t', now) > MAX_AGE:
            log(name + ': dropped, too old: ' + m['body'].get('title', ''))
            q.pop(0)
            continue
        try:
            _post(c, m['body'], key)
        except Exception as e:
            m['tries'] = m.get('tries', 0) + 1
            m['next'] = now + RETRY_AFTER[min(m['tries'] - 1, len(RETRY_AFTER) - 1)]
            log('%s retry failed (%d): %s' % (name, m['tries'], e))
            _save_pending(q, qfile)
            return False
        log(name + ' sent late: ' + m['body'].get('title', ''))
        q.pop(0)
    _save_pending(q, qfile)
    return True


def flush(c):
    """Sends what waits for each service; True when nothing waits any more."""
    done = True
    for t in _targets(c):
        done = _flush_one(c, t) and done
    return done


def next_retry(c):
    """When the earliest queued message is due again (0: none waiting)."""
    due = [q[0].get('next', 0) for q in (_pending(t[2]) for t in _targets(c)) if q]
    return min(due) if due else 0


def _send_one(c, target, body, title):
    name, key, qfile = target
    # older messages still waiting go first – "installed" must not come before "installing"
    if not _flush_one(c, target):
        q = _pending(qfile)
        q.append({'body': body, 't': time.time(), 'tries': 0, 'next': 0})
        _save_pending(q, qfile)
        log(name + ' queued: ' + title)
        return
    for wait in (0, 10):
        if wait:
            time.sleep(wait)
        try:
            _post(c, body, key)
            return
        except Exception as e:
            log(name + ' failed: ' + str(e))
    q = _pending(qfile)
    q.append({'body': body, 't': time.time(), 'tries': 0, 'next': time.time() + RETRY_AFTER[0]})
    _save_pending(q, qfile)
    log(name + ' queued: ' + title)


def push(c, title, message, actions=None, tags=None, priority=3, seq=None):
    body = {'topic': c['TOPIC'], 'title': title, 'message': message, 'priority': priority}
    # no sequence_id (9); the seq argument is kept so callers stay unchanged
    if actions:
        body['actions'] = actions
    if tags:
        body['tags'] = tags
    for t in _targets(c):
        _send_one(c, t, body, title)


def confirms(c, since):
    """New messages on the confirm topic: (text, id) – polled, nothing is held open."""
    url = c['NOTIFY_URL'].rstrip('/') + '/' + urllib.parse.quote(c['CONFIRM']) + '/json?poll=1&since=' + urllib.parse.quote(since or 'all')
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            out = []
            for line in r.read().decode('utf-8', 'replace').splitlines():
                try:
                    m = json.loads(line)
                except ValueError:
                    continue
                if m.get('event') == 'message':
                    out.append((str(m.get('message', '')), str(m.get('id', ''))))
            return out
    except Exception as e:
        log('confirm poll failed: ' + str(e))
        return []


def listen(c, since, until, quick=False):
    """Waits on the confirm topic until a message comes or the time is up. notify answers polls only
    (12), so it asks every few seconds while an offer is open (the tap is seen within 5 s), otherwise
    every POLL_EVERY seconds."""
    every = 5 if quick else max(5, int(c['POLL_EVERY']))
    while True:
        out = confirms(c, since)
        if out or time.time() + every > until:
            return out
        time.sleep(every)


def remind_at(c, st):
    """When the open offer is to be sent again (13); 0: never."""
    off = st.get('offer') or {}
    wait = int(c.get('REMIND_EVERY', 86400) if off.get('n') else c.get('REMIND_AFTER', 300))
    return off.get('last', off.get('t', 0)) + wait if off and wait > 0 else 0


def remind(c, st, man):
    """Sends the open offer again when it is time (13, REMINDERS above)."""
    at = remind_at(c, st)
    if not man or not at or time.time() < at or st['offer'].get('version') != man['version'] or next_retry(c):
        return
    if installed_version() == man['version']:
        st.pop('offer', None)
        save_state(st)
        return
    offer(c, st, man, again=True)


def offer(c, st, man, again=False):
    if again:   # the same code: every message of this version keeps a button that works
        code = st['offer']['code']
        st['offer'].update(n=st['offer'].get('n', 0) + 1, last=int(time.time()))
    else:
        code = secrets.token_hex(6)
        st['offer'] = {'version': man['version'], 'code': code, 't': int(time.time())}
    save_state(st)
    url = c['NOTIFY_URL'].rstrip('/') + '/' + urllib.parse.quote(c['CONFIRM'])
    notes = (man.get('notes') or '').strip()
    if man.get('shortcut_note'):
        notes += '\n\n' + man['shortcut_note']
    have = installed_version()
    # first line: from which version to which, so the message says at once what the button does
    head = ('Update ' + have + ' -> ' + man['version']) if have else ('Install ' + man['version'])
    push(c, 'Fundus v' + man['version'] + (' ready – reminder' if again else ' ready'),
         head + '\n\n' + (notes[:1800] or 'New version.'),
         actions=[{'action': 'http', 'label': 'Update & Install', 'url': url, 'method': 'POST',
                   'body': 'install ' + man['version'] + ' ' + code, 'clear': True}], tags=['package'],
         seq=seq_of(man['version']))
    log(('reminded of v' if again else 'offered v') + man['version'])


def install(c, st, man):
    repo = os.path.join(STATE_DIR, 'repo')
    src = os.path.join(repo, man.get('file') or 'fundus_installer.sh')
    h = hashlib.sha256()
    with open(src, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    if h.hexdigest() != man.get('sha256'):
        push(c, 'Fundus v' + man['version'] + ': not installed', 'The installer checksum does not match manifest.json.', tags=['warning'], priority=4)
        log('checksum mismatch – not installed')
        return
    tmp = tempfile.mkdtemp(prefix='fundus-deploy-')
    inst = os.path.join(tmp, 'fundus_installer_v' + man['version'].replace('.', '_') + '.sh')
    shutil.copyfile(src, inst)
    before = installed_version()   # for the message at the end: "Updating <before> to <new> took …"
    # at once after the tap, with a sound (6, Jo: no answer after pressing the button)
    push(c, 'Fundus v' + man['version'] + ' installing …',
         (('Updating %s to %s' % (before, man['version'])) if before and before != man['version']
          else ('Installing %s' % man['version'])) + ' – the message "installed" follows in about half a minute.',
         tags=['hourglass'], priority=3, seq=seq_of(man['version']))
    log('installing v' + man['version'])
    if st.get('offer'):   # tapped: should it fail, the next reminder comes in a day
        st['offer'].update(n=st['offer'].get('n', 0) + 1, last=int(time.time()))
        save_state(st)
    t0 = time.time()
    try:
        r = subprocess.run(['bash', inst, *c['INSTALL_ARGS'].split()], capture_output=True, text=True, timeout=3600)
        out = (r.stdout or '') + (r.stderr or '')
        code = r.returncode
    except Exception as e:
        out, code = str(e), -1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    with open(os.path.join(STATE_DIR, 'last_install.log'), 'w', encoding='utf-8') as f:
        f.write(out)
    now = installed_version()
    tail = '\n'.join([x for x in out.splitlines() if x.strip()][-8:])
    if code == 0 and now == man['version']:
        st['installed'] = now
        st.pop('offer', None)
        save_state(st)
        took = '%d s' % (time.time() - t0)
        push(c, 'Fundus v' + now + ' installed',
             ('Updating %s to %s took %s.' % (before, now, took)) if before and before != now
             else ('Installing %s took %s.' % (now, took)), tags=['white_check_mark'], seq=seq_of(now))
        log('installed v' + now)
    else:
        push(c, 'Fundus v' + man['version'] + ': installation failed',
             'Exit code %s, installed: %s\n\n%s' % (code, now or '–', tail[-1500:]), tags=['x'], priority=4,
             seq=seq_of(man['version']))
        log('install failed (%s)' % code)


def self_update(me):
    """The package may bring a newer deploy service: it replaces this file. True when it did."""
    for cand in glob.glob('/var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/deploy/fundus_deploy.py') + \
            glob.glob('/var/www/*/apps/fundus/tools/deploy/fundus_deploy.py') + glob.glob('/var/www/*/custom_apps/fundus/tools/deploy/fundus_deploy.py'):
        try:
            if open(cand, 'rb').read() != open(me, 'rb').read():
                shutil.copyfile(cand, me + '.part')
                os.replace(me + '.part', me)
                return True
        except OSError:
            pass
        return False
    # Nextcloud in Docker: the new deploy service is in the container
    dc = docker_container()
    new = container_file(dc, 'tools/deploy/fundus_deploy.py') if dc else None
    try:
        if new and new != open(me, 'rb').read():
            with open(me + '.part', 'wb') as f:
                f.write(new)
            os.replace(me + '.part', me)
            return True
    except OSError:
        pass
    return False


UPDATE_CMD = '/usr/local/sbin/fundus-update'


def put_command(me):
    """`fundus-update` on the server (10): calls this file with --now."""
    body = '#!/bin/sh\n# Fundus: install the newest version now, without waiting for the button (fundus-deploy)\nexec /usr/bin/env python3 %s --now "$@"\n' % me
    try:
        if not os.path.exists(UPDATE_CMD) or open(UPDATE_CMD, encoding='utf-8').read() != body:
            os.makedirs(os.path.dirname(UPDATE_CMD), exist_ok=True)
            with open(UPDATE_CMD + '.part', 'w', encoding='utf-8') as f:
                f.write(body)
            os.chmod(UPDATE_CMD + '.part', 0o755)
            os.replace(UPDATE_CMD + '.part', UPDATE_CMD)
            log('command ready: ' + UPDATE_CMD)
    except OSError as e:
        log('command not written: ' + str(e))


def now(args):
    """The parallel way (10): what the button does, started on the server itself."""
    global CONF
    if os.geteuid() != 0:
        raise SystemExit('Please start it with sudo: sudo fundus-update')
    c = CONF = conf()
    st = load_state()
    man = None
    for k in range(3):
        man = fetch(c)   # the service may be fetching at this moment: then once more
        if man and man.get('version'):
            break
        time.sleep(3)
    if not man or not man.get('version'):
        raise SystemExit('The repository could not be fetched – see above.')
    have = installed_version()
    if man['version'] == have:
        log('v' + have + ' is installed – nothing to do.')
        return 0
    log('waiting: v' + man['version'] + ' (installed: ' + (have or '–') + ')')
    if '--check' in args:
        return 0
    install(c, st, man)
    if installed_version() != man['version']:
        log('see /var/lib/fundus-deploy/last_install.log')
        return 1
    if self_update(os.path.realpath(__file__)):
        log('deploy service updated – restarting it')
        subprocess.run(['systemctl', 'restart', 'fundus-deploy'], capture_output=True)
    flush(c)   # the messages for the phone; if notify is away, the service sends them on later
    return 0


def start_state():
    """The state at the start of the service."""
    st = load_state()
    if 'since' not in st or st.get('confirm_via') != 'notify':
        # older confirmations count for nothing; a since from ntfy (before 12) means nothing to notify
        st['since'] = str(int(time.time()))
        st['confirm_via'] = 'notify'
        save_state(st)
    try:
        os.remove(os.path.join(STATE_DIR, PENDING))   # the old ntfy queue (before 12)
    except OSError:
        pass
    return st


def main():
    global CONF
    if '--now' in sys.argv[1:]:
        sys.exit(now(sys.argv[1:]))
    c = CONF = conf()
    os.makedirs(STATE_DIR, exist_ok=True)
    os.chmod(STATE_DIR, 0o700)
    st = start_state()
    me = os.path.realpath(__file__)
    # Fundus installed by hand (not by the button): its newer deploy service is taken up on the next start (10)
    if self_update(me):
        log('deploy service updated – restarting')
        os.execv(sys.executable, [sys.executable, me])
    log('fundus-deploy %s: %s, topic %s' % (VERSION, c['REPO'], c['TOPIC']))
    put_command(me)
    man = None
    next_fetch = 0
    while True:
        if time.time() >= next_fetch:
            next_fetch = time.time() + max(60, int(c['FETCH_EVERY']))
            m = fetch(c)
            if m and m.get('version'):
                man = m
                have = installed_version()
                if have and have != st.get('installed'):
                    st['installed'] = have
                    save_state(st)
                if man['version'] != have and (st.get('offer') or {}).get('version') != man['version']:
                    offer(c, st, man)
        flush(c)
        remind(c, st, man)
        until = min([next_fetch] + [t for t in (next_retry(c), remind_at(c, st)) if t])
        for text, mid in listen(c, st.get('since'), max(until, time.time() + 5), quick=time.time() - (st.get('offer') or {}).get('t', 0) < 86400):   # quick for a day after an offer
            st['since'] = mid or st.get('since')
            save_state(st)
            parts = text.split()
            off = st.get('offer') or {}
            if (len(parts) == 3 and parts[0] == 'install' and man and off
                    and parts[1] == off.get('version') == man.get('version') and parts[2] == off.get('code')):
                if installed_version() == man['version']:
                    # already installed meanwhile with `fundus-update` on the server (10)
                    st.pop('offer', None)
                    save_state(st)
                    push(c, 'Fundus v' + man['version'] + ' is already installed', 'Nothing to do.',
                         tags=['information_source'], priority=2, seq=seq_of(man['version']))
                    continue
                install(c, st, man)
                if self_update(me):
                    log('deploy service updated – restarting')
                    os.execv(sys.executable, [sys.executable, me])
            elif parts and parts[0] == 'install':
                log('confirmation ignored (old or wrong code): ' + ' '.join(parts[:2]))
                # a second tap on a button that could not be taken away (7): say so instead of nothing
                if len(parts) >= 2 and parts[1] == installed_version():
                    push(c, 'Fundus v' + parts[1] + ' is already installed', 'Nothing to do.',
                         tags=['information_source'], priority=2, seq=seq_of(parts[1]))


if __name__ == '__main__':
    main()
