#!/bin/bash
#
# build_installer.sh – builds the Fundus installer: ONE file (fundus_installer_vX_Y_Z_B.sh) that
# carries the whole app with its PHP libraries and installs it on any server with Nextcloud
# (tools/install_fundus.sh with the app packed behind it, checked by its SHA-256). 1.1.1.122.
#
# One way for every installer that is not made on the Mac: the private deploy repository
# (tools/publish_fundus.sh) and the GitHub releases (.github/workflows/release.yml).
#
# Usage:
#     tools/build_installer.sh <project or repository folder> <output folder> [--shortcut <folder>]
#
#   --shortcut <folder>  a folder with the signed iPhone shortcut (fundus.shortcut, target) – it
#                        goes into the package; without it the installer keeps a server's own one
#   FD_VENDOR_CACHE      where the PHP libraries are kept between builds (default ~/.cache/fundus-vendor)
#
# Prints at the end: INSTALLER=<path>, VERSION=…, SHA256=…, SIZE=…
#
set -euo pipefail
die() { echo "ERROR: $*" >&2; exit 1; }
say() { echo "$*" >&2; }

[ $# -ge 2 ] || die "usage: $0 <project folder> <output folder> [--shortcut <folder>]"
ROOT="$(cd "$1" && pwd)"
mkdir -p "$2"
OUT="$(cd "$2" && pwd)"
SC=""
if [ "${3:-}" = "--shortcut" ] && [ -n "${4:-}" ] && [ -s "$4/fundus.shortcut" ]; then
    SC="$(cd "$4" && pwd)"
fi
command -v composer >/dev/null || die "composer missing"

V_APP="$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' "$ROOT/appinfo/info.xml" | head -1)"
[ -n "$V_APP" ] || die "no version in appinfo/info.xml"
grep -q '^__FUNDUS_PAYLOAD__$' "$ROOT/tools/install_fundus.sh" || die "install_fundus.sh without marker __FUNDUS_PAYLOAD__"

# --- MiniMark complete? (1.2.6.18: a package without minimark/vendor – code colours, formulas, spelling –
# went out as 1.2.6.14–1.2.6.17 unnoticed) --------------------------------------------------------------
for f in minimark/index.html minimark/sw.js minimark/vendor/highlight.min.js minimark/vendor/katex/katex.min.js minimark/vendor/hunspell.wasm minimark/vendor/pdfjs minimark/vendor/mermaid/mermaid.min.js minimark/vendor/LICENSE-mermaid.txt; do
    [ -e "$ROOT/$f" ] || die "MiniMark incomplete: $f missing – copy web/ of the MiniMark package to minimark/ again"
done

# --- PHP libraries --------------------------------------------------------------------------------
CACHE="${FD_VENDOR_CACHE:-$HOME/.cache/fundus-vendor}"
mkdir -p "$CACHE"
if ! cmp -s "$ROOT/composer.json" "$CACHE/composer.json" || [ ! -f "$CACHE/vendor/autoload.php" ]; then
    say "fetching PHP libraries …"
    cp "$ROOT/composer.json" "$CACHE/composer.json"
    rm -rf "$CACHE/vendor" "$CACHE/composer.lock"
    (cd "$CACHE" && composer install --no-dev --optimize-autoloader --no-interaction --quiet) || die "composer install failed"
fi
say "  PHP libraries: $(find "$CACHE/vendor" -type f | wc -l | tr -d ' ') files"

# --- the app ----------------------------------------------------------------------------------------
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/fundus"
# only what runs on the server (as update_fundus.sh: notes, build and Mac tools stay at home)
on_server() {
    case "$1" in
        src/*|tools/build.js|tools/code_check.js|tools/commit_check.php|MEMORY/*|*/MEMORY/*|tests/*|docs/*|.github/*|tools/update_fundus.sh|tools/install_fundus.sh|tools/make_shortcut.php|tools/publish_fundus.sh|tools/build_installer.sh|tools/repo/*|vendor/*|shortcut/*) return 1 ;;
        */*) return 0 ;;
        *.md|LICENSE) return 1 ;;
    esac
    return 0
}
(cd "$ROOT" && find . -type f -not -name '.DS_Store' -not -path './.git/*' -not -path '*/__pycache__/*' | sed 's#^\./##' | sort) | while IFS= read -r rel; do
    if on_server "$rel"; then echo "$rel"; fi
done > "$STAGE/files.txt"
(cd "$ROOT" && tar -cf - -T "$STAGE/files.txt") | (cd "$STAGE/fundus" && tar -xf -) || die "assembling failed"
cp -r "$CACHE/vendor" "$STAGE/fundus/vendor"
if [ -n "$SC" ]; then
    mkdir -p "$STAGE/fundus/shortcut"
    cp "$SC/fundus.shortcut" "$STAGE/fundus/shortcut/"
    if [ -s "$SC/target" ]; then cp "$SC/target" "$STAGE/fundus/shortcut/"; else echo '*' > "$STAGE/fundus/shortcut/target"; fi
    say "  iPhone shortcut: included"
fi
NFILES="$(find "$STAGE/fundus" -type f | wc -l | tr -d ' ')"
tar --owner=0 --group=0 --no-xattrs -czf "$STAGE/payload.tgz" -C "$STAGE" fundus || die "packing failed"
P_SHA="$(sha256sum "$STAGE/payload.tgz" | cut -d' ' -f1)"
INST="$OUT/fundus_installer_v${V_APP//./_}.sh"
{
    sed -e "s/^FD_PAYLOAD_SHA=\"\"$/FD_PAYLOAD_SHA=\"$P_SHA\"/" -e "s/^FD_PAYLOAD_VER=\"\"$/FD_PAYLOAD_VER=\"$V_APP\"/" "$ROOT/tools/install_fundus.sh"
    cat "$STAGE/payload.tgz"
} > "$INST"
grep -q "^FD_PAYLOAD_SHA=\"$P_SHA\"$" "$INST" || die "checksum not filled in"
chmod 755 "$INST"
say "  installer: $NFILES files, $(du -h "$INST" | cut -f1)"
echo "INSTALLER=$INST"
echo "VERSION=$V_APP"
echo "SHA256=$(sha256sum "$INST" | cut -d' ' -f1)"
echo "SIZE=$(stat -c %s "$INST")"
