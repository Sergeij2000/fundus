#!/usr/bin/env bash
#
# Fundus – build the installer without a Mac and hand it to the server's deploy service
# (remote build, 1.1.1.108). Counterpart of update_fundus.sh (Mac), steps 3–5:
#
#   1. checks the version numbers in the project
#   2. fetches the PHP libraries (composer install → vendor/, cached between runs)
#   3. builds ONE installer, fundus_installer.sh (same form as on the Mac; checksum inside)
#   4. writes manifest.json (version, SHA-256, size, the changes of this version)
#   5. public repository (optional, 1.1.1.110): the source code under AGPL with readable documents –
#      README, installation, help (each in German and English), notes for developers, changes, licence, security,
#      issue forms and the GitHub action that builds, signs and hands versions X.Y.Z.0 to the
#      Nextcloud App Store – cleaned of the details of the developer's own server (the build stops if
#      one is left); one commit and a tag vX per version
#   6. private deploy repository: installer and manifest on the branch "deploy" as its only commit
#      (force: it holds only the latest installer); the server's deploy service reads that branch
#
# The server's deploy service (tools/deploy/) sees the new version, asks on the iPhone via notify
# and installs after "Installieren".
#
# Not here: the iPhone shortcut "Fundus+" – only a Mac can sign it. The package carries none;
# the installer keeps the one installed so far. When the shortcut's sources changed, this script
# says so (then run update_fundus.sh on the Mac once).
#
# Usage:
#     tools/publish_fundus.sh <project folder> <deploy repository clone> [<public repository clone>] [--no-push]
#
set -euo pipefail
die() { echo "ERROR: $*" >&2; exit 1; }
say() { echo "$*"; }

[ $# -ge 2 ] || die "usage: $0 <project folder> <deploy repository> [<public repository>] [--no-push]"
ROOT="$(cd "$1" && pwd)"
REPO="$(cd "$2" && pwd)"
PUB=""
PUSH=1
for a in "${@:3}"; do
    case "$a" in
        --no-push) PUSH=0 ;;
        *) PUB="$(cd "$a" && pwd)" ;;
    esac
done
command -v composer >/dev/null || die "composer missing"
command -v git >/dev/null || die "git missing"

# --- 1. versions ------------------------------------------------------------------------------
V_APP="$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' "$ROOT/appinfo/info.xml" | head -1)"
[ -n "$V_APP" ] || die "no version in appinfo/info.xml"
for f in js/app.js; do
    grep -q "VERSION = '$V_APP'" "$ROOT/$f" || die "$f: VERSION does not match $V_APP"
done
grep -q "SCRIPT_VERSION=\"$V_APP\"" "$ROOT/tools/update_fundus.sh" || die "update_fundus.sh: SCRIPT_VERSION does not match $V_APP"
grep -q '^__FUNDUS_PAYLOAD__$' "$ROOT/tools/install_fundus.sh" || die "install_fundus.sh without marker __FUNDUS_PAYLOAD__"
say "Fundus v$V_APP"
# the delivered scripts are built from src/ (1.2.4.1) – never published when they differ from it
if [ -d "$ROOT/src" ]; then
    node "$ROOT/tools/build.js" --check >/dev/null || die "js/ does not match src/ – run node tools/build.js"
    php "$ROOT/tools/commit_check.php" || die "commit check: a write to the database past the one door (php tools/commit_check.php)"
    node "$ROOT/tools/code_check.js" || die "code check: new findings in src/ (node tools/code_check.js)"
fi

# --- store versions only after the checks (1.2.0.2, Jo: a regression in a main function must never reach
# the App Store again) – mail over time, storage running short, the OCR service. Other versions skip them
# (they stay quick); FD_RUN_CHECKS=1 runs them for any version.
if [[ "$V_APP" == *.0 || "${FD_RUN_CHECKS:-}" = 1 ]]; then
    [ -f "$ROOT/tests/run_checks.sh" ] || die "store version without tests/run_checks.sh"
    # a good run counts while nothing it looked at is newer than its beginning (1.3.6.0); this script and the notes do not count
    PASSED="$(dirname "${FUNDUS_TEST_VENDOR:-$HOME/.cache/fundus-tests/vendor}")/passed"
    if [ -f "$PASSED" ] && [ -z "$(find "$ROOT" -type f -newer "$PASSED" -not -path '*/vendor/*' -not -path '*/__pycache__/*' \
        -not -path '*/tools/publish_fundus.sh' -not -name '*.md' -print -quit)" ]; then
        say "  checks passed before, nothing changed since ($(date -r "$PASSED" '+%F %T'))"
    else
        say "  checks before the store version …"
        bash "$ROOT/tests/run_checks.sh" || die "checks failed – no store version"
    fi
fi

# --- the workflow file shown in INSTALL.md must be the real one ---------------------------------------
python3 - "$ROOT" <<'PYCHK' || die "INSTALL.md: the example release.yml differs from tools/repo/github/workflows/release.yml"
import sys, re
r = sys.argv[1]
doc = open(r + '/INSTALL.md', encoding='utf-8').read()
m = re.search(r'<!-- release\.yml:[^>]*-->\n```yaml\n(.*?)\n```', doc, re.S)
real = open(r + '/tools/repo/github/workflows/release.yml', encoding='utf-8').read().rstrip('\n')
sys.exit(0 if m and m.group(1) == real else 1)
PYCHK

# --- 2. installer (tools/build_installer.sh – the same way as the GitHub releases) ------------------
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
# the signed iPhone shortcut lies in the public repository (shortcut/, put there from a Mac)
SCDIR=""
[ -n "$PUB" ] && [ -s "$PUB/shortcut/fundus.shortcut" ] && SCDIR="$PUB/shortcut"
BUILD="$(bash "$ROOT/tools/build_installer.sh" "$ROOT" "$STAGE/out" ${SCDIR:+--shortcut "$SCDIR"})" || die "building the installer failed"
INST="$(sed -n 's/^INSTALLER=//p' <<<"$BUILD")"
I_SHA="$(sed -n 's/^SHA256=//p' <<<"$BUILD")"
I_SIZE="$(sed -n 's/^SIZE=//p' <<<"$BUILD")"
[ -s "$INST" ] || die "no installer"

# --- shortcut: did its sources change since the last package? -------------------------------------
# (1.2.3.13: the page code the shortcut carries – js/bookmarklet.js – counts too; a change there went unnoticed)
fp_sc() { { sed -n -e '/function shortcutSource/,/^\t}/p' -e '/function plist/,$p' "$ROOT/lib/Service/Shortcut.php" 2>/dev/null; grep -v 'Version' "$ROOT/tools/make_shortcut.php" 2>/dev/null; cat "$ROOT/js/bookmarklet.js" 2>/dev/null; } | sha256sum | cut -c1-12; }
SC_FP="$(fp_sc)"
git -C "$REPO" fetch -q origin 2>/dev/null || true
SC_OLD="$(cd "$REPO" && git show origin/deploy:manifest.json 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("shortcut_fp",""))' 2>/dev/null || true)"
SC_NOTE=""
# the signed shortcut in the public repository (for the releases) was made from these sources?
if [ -n "$SCDIR" ] && [ "$(cat "$SCDIR/source.fp" 2>/dev/null || true)" != "$SC_FP" ]; then
    say "  NOTE: the iPhone shortcut in the public repository is older than its sources – sign it on a Mac and give it to Claude"
fi
if [ -n "$SC_OLD" ] && [ "$SC_OLD" != "$SC_FP" ]; then
    SC_NOTE="The iPhone shortcut has changed – run update_fundus.sh once on a Mac so that it is signed again."
    say "  NOTE: $SC_NOTE"
fi

# --- 4. manifest: the changes of this version from CHANGELOG.md -----------------------------------
NOTES="$(awk -v v="## $V_APP " 'index($0, v) == 1 { on = 1; next } on && /^## / { exit } on' "$ROOT/CHANGELOG.md" | sed -e '/^[[:space:]]*$/d' -e '/^<!--/d' | head -c 1500)"
python3 - "$STAGE/manifest.json" "$V_APP" "$I_SHA" "$I_SIZE" "$SC_FP" "$NOTES" "$SC_NOTE" <<'PY'
import json, sys, time
path, ver, sha, size, fp, notes, scnote = sys.argv[1:8]
json.dump({'version': ver, 'file': 'fundus_installer.sh', 'sha256': sha, 'size': int(size),
           'built': int(time.time()), 'shortcut_fp': fp, 'notes': notes, 'shortcut_note': scnote},
          open(path, 'w'), ensure_ascii=False, indent=1)
PY
say "  manifest.json: v$V_APP, SHA-256 ${I_SHA:0:12}…"

# --- 5. public repository: source and documents ------------------------------------------------------
SAN="$ROOT/tools/repo/sanitize.sed"
# written in pieces, so that this script itself (it is in the public repository) holds none of them
PRIV="more\\.fab""ry|hj""fabry|192\\.16""8\\.|:91""20|jo-bu""ild-|notify\\.jofa""bry"
# commits under the repository owner's GitHub account (its no-reply address, not a private one) and
# without a signature of the build machine: GitHub then names the owner and shows no "Unverified"
# (1.1.1.128). FD_GIT_NAME / FD_GIT_EMAIL change it; FD_COMMIT_TRAILER adds lines to the message.
GIT=(git -c user.name="${FD_GIT_NAME:-Sergeij2000}" -c user.email="${FD_GIT_EMAIL:-372611+Sergeij2000@users.noreply.github.com}"
    -c commit.gpgsign=false -c tag.gpgsign=false)
if [ -n "$PUB" ]; then
    OUT="$STAGE/public"
    mkdir -p "$OUT/docs" "$OUT/.github"
    # the source: what the app is made of, without the working notes and private tools' settings
    (cd "$ROOT" && find . -type f -not -path './.git/*' -not -path './vendor/*' -not -path './MEMORY/*' -not -path './tests/*' \
        -not -path './tools/repo/*' -not -path './shortcut/*' -not -path '*/__pycache__/*' -not -name '.DS_Store' \
        -not -name 'SESSION.md' -not -name 'KONZEPT.md' -not -name 'INSTALL.md' -not -name 'README.md' -not -name '*.new[0-9]*' \
        -not -name 'composer.lock' -not -path './COPYING' | sed 's#^\./##') > "$STAGE/pub.txt"
    (cd "$ROOT" && tar -cf - -T "$STAGE/pub.txt") | (cd "$OUT" && tar -xf -)
    # minimark/ is MiniMark's own; its README stays (only the project's own README is replaced)
    [ -f "$ROOT/minimark/README.md" ] && cp "$ROOT/minimark/README.md" "$OUT/minimark/README.md"
    # the developer's own server out of every text file
    grep -rlIE "$PRIV" "$OUT" 2>/dev/null | while IFS= read -r f; do sed -i -f "$SAN" "$f"; done
    # a real company's name in MiniMark's comments (1.3.6.0): MiniMark is another project, so only this copy is changed
    [ -f "$ROOT/tools/repo/minimark.sed" ] && sed -i -f "$ROOT/tools/repo/minimark.sed" "$OUT/minimark/index.html"
    # documents
    NC_MIN="$(sed -n 's:.*<nextcloud min-version="\([0-9]*\)".*:\1:p' "$ROOT/appinfo/info.xml")"
    NC_MAX="$(sed -n 's:.*max-version="\([0-9]*\)".*:\1:p' "$ROOT/appinfo/info.xml" | head -1)"
    PHP_MIN="$(sed -n 's:.*<php min-version="\([0-9.]*\)".*:\1:p' "$ROOT/appinfo/info.xml")"
    # the start page and the installation, English and German, in the words of the help (1.3.0.0, Jo)
    mkdir -p "$STAGE/pages"
    for f in README.md README.de.md; do
        sed -e "s/{{VERSION}}/${V_APP%.0}/g" -e "s/{{NC_MIN}}/$NC_MIN/g" -e "s/{{NC_MAX}}/$NC_MAX/g" -e "s/{{PHP_MIN}}/$PHP_MIN/g" \
            "$ROOT/tools/repo/$f.in" > "$STAGE/pages/$f"
    done
    HB="$ROOT/tools/help/build.py"
    python3 "$HB" --page en "$STAGE/pages/README.md" "$OUT/README.md" img/help
    python3 "$HB" --page de "$STAGE/pages/README.de.md" "$OUT/README.de.md" img/help
    python3 "$HB" --page en "$ROOT/tools/repo/INSTALL.md" "$OUT/docs/INSTALL.md" ../img/help
    python3 "$HB" --page de "$ROOT/tools/repo/INSTALLATION.md" "$OUT/docs/INSTALLATION.md" ../img/help
    # the quick start for beginners, with the scan to try text recognition (1.3.4.0, Jo)
    python3 "$HB" --page en "$ROOT/tools/repo/QUICKSTART.md" "$OUT/docs/QUICKSTART.md" ../img/help
    python3 "$HB" --page de "$ROOT/tools/repo/QUICKSTART.de.md" "$OUT/docs/QUICKSTART.de.md" ../img/help
    cp "$ROOT/tools/repo/files/Fundus_Testscan.pdf" "$OUT/docs/Fundus_Testscan.pdf"
    cp "$ROOT/COPYING" "$OUT/LICENSE"
    cp "$ROOT/tools/repo/SECURITY.md" "$OUT/SECURITY.md"
    # the known open faults of this version next to CHANGELOG.md (1.2.3.35, Jo), always named OFFEN.md (1.2.4.0, Jo)
    if [ -f "$ROOT/tests/OFFEN_$V_APP.md" ]; then
        sed -f "$SAN" "$ROOT/tests/OFFEN_$V_APP.md" > "$OUT/OFFEN.md"
    else
        say "  note: tests/OFFEN_$V_APP.md is missing – no list of open faults in the repository"
    fi
    python3 "$ROOT/tools/help/build.py" --docs "$OUT/docs"   # HILFE.md, HELP.md, icons/ (1.2.7.112)
    # for developers: build, checks, delivery, and the server settings in detail
    {
        sed -e '1s/.*/# Fundus for developers/' -e '/^Stand: /d' "$ROOT/INSTALL.md"
        echo "## Server settings in detail"
        echo
        awk '/^## Server settings/ { on = 1 } /^## License/ { on = 0 } /^## Internet services/ { on = 1 } /^## Package for the App Store/ { on = 0 } on' "$ROOT/README.md" \
            | sed -e '/^## Server settings$/d' -e 's/^## /### /'
    } | sed -f "$SAN" > "$OUT/docs/DEVELOPMENT.md"
    # workflow files cannot be pushed with the Claude GitHub app token – they are added once on github.com
    cp -r "$ROOT/tools/repo/github/." "$OUT/.github/"; rm -rf "$OUT/.github/workflows"
    # screenshots for the App Store (appinfo/info.xml), made-up example data only
    [ -d "$ROOT/tools/repo/images" ] && mkdir -p "$OUT/docs/images" && cp "$ROOT/tools/repo/images/"*.png "$OUT/docs/images/"
    python3 "$HB" --links "$OUT" || die "a link in the GitHub pages leads nowhere"
    # nothing private may leave
    if grep -rlIE "$PRIV" "$OUT" >/dev/null 2>&1; then
        grep -rnIE "$PRIV" "$OUT" | head -5 >&2
        die "private details in the public repository – extend tools/repo/sanitize.sed"
    fi
    # nor a name out of the developer's own documents, folders or mails, not even in a comment (1.3.5.14, Jo: the name of
    # a private folder had stood in comments since 1.3.5.5). The names are in tools/repo/, which is not copied
    python3 "$ROOT/tools/repo/private_names.py" --check "$OUT" >&2 || die "private names in the public repository – tools/repo/private_names.tsv says what to write instead"
    if grep -qE "\\bH""UK" "$OUT/minimark/index.html"; then die "a real company's name in minimark/index.html – extend tools/repo/minimark.sed"; fi
    say "  public: $(find "$OUT" -type f | wc -l | tr -d ' ') files – source, README, docs/, LICENSE, SECURITY, .github/"
fi

[ "$PUSH" = 1 ] || { say "Done (without push) – result in $STAGE"; trap - EXIT; exit 0; }

if [ -n "$PUB" ]; then
    cd "$PUB"
    git fetch -q origin "+refs/heads/main:refs/remotes/origin/main" 2>/dev/null || true
    if git rev-parse -q --verify origin/main >/dev/null; then
        git checkout -q -B main origin/main
    else
        git checkout -q --orphan main 2>/dev/null || git checkout -q main
    fi
    # everything anew, except a signed iPhone shortcut put there from the Mac (shortcut/)
    # and workflow files added on github.com (.github/workflows/)
    { git ls-files | grep -vE '^(shortcut|\.github/workflows)/' || true; } | while IFS= read -r f; do git rm -q --cached -- "$f"; rm -f -- "$f"; done
    cp -r "$OUT/." "$PUB/"
    git add -A
    git diff --cached --quiet || "${GIT[@]}" commit -q -m "Fundus v$V_APP" ${FD_COMMIT_TRAILER:+-m "$FD_COMMIT_TRAILER"}
    git rev-parse -q --verify "refs/tags/v$V_APP" >/dev/null || "${GIT[@]}" tag -a "v$V_APP" -m "Fundus v$V_APP"
    # FD_PUB_LOCAL=1: the public repository is only committed here, not pushed (1.3.6.0: a new repository that waits until its
    # settings are made on github.com); the deploy repository below goes out as ever
    if [ "${FD_PUB_LOCAL:-}" = 1 ]; then
        say "  public repository: v$V_APP committed in $PUB, not pushed"
    else
        git -c push.negotiate=true push -q origin main || die "push (public repository) failed"
        # tags may be refused (e.g. from a Claude session); then create the release on github.com
        git -c push.negotiate=true push -q origin "refs/tags/v$V_APP" 2>/dev/null || say "  note: tag v$V_APP not pushed – the Release action on GitHub creates it"
        say "  public repository: v$V_APP$( [[ "$V_APP" == *.0 ]] && echo ' – goes to the App Store after approval')"
    fi
fi

# --- 6. installer and manifest on "deploy" of the private repository ---------------------------------------
cd "$REPO"
git fetch -q origin 2>/dev/null || true
git checkout -q --orphan fd-deploy 2>/dev/null || { git branch -D fd-deploy -q; git checkout -q --orphan fd-deploy; }
git rm -rq --cached . >/dev/null 2>&1 || true
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp "$INST" fundus_installer.sh
cp "$STAGE/manifest.json" manifest.json
git add fundus_installer.sh manifest.json
"${GIT[@]}" commit -q -m "Fundus v$V_APP (Installer)" ${FD_COMMIT_TRAILER:+-m "$FD_COMMIT_TRAILER"}
git -c push.negotiate=true push -q -f origin fd-deploy:deploy || die "push (deploy) failed"
git checkout -q -B deploy
git branch -D fd-deploy -q 2>/dev/null || true
say "Done: v$V_APP is ready – the server will report via notify."
