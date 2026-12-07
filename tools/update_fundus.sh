#!/usr/bin/env bash
#
# Fundus – Update aus einem Paket (Mac)
#
#   1. prüft das Paket (Versionsnummern gleich, ZIP-Name passt)
#   2. aktualisiert das Projekt im AKTUELLEN Ordner (Standard: ~/Electron/Fundus) –
#      kopiert wird nur, was sich unterscheidet; Dateien, die nicht mehr im Paket
#      liegen, werden gemeldet, aber NICHT gelöscht; vendor/ bleibt
#   3. holt die PHP-Bibliotheken (composer install → vendor/)
#   3a. signiert den iPhone-Kurzbefehl „Fundus+“ (nur wenn er sich geändert hat; braucht php
#       und den Befehl shortcuts – auf dem Mac vorhanden); er reist mit der App – auf dem
#       iPhone dann im Konto-Menü der Fundus-App „iPhone-Kurzbefehl … laden“
#   4. packt alles (App, vendor/, Kurzbefehl) in EINE Datei: fundus_installer_vX_Y_Z_B.sh, neben das
#      ZIP gelegt. Diese Datei allein genügt, um Fundus auf einem Server mit Nextcloud zu installieren.
#   5. lädt sie per SFTP nach ~/Downloads auf dem Server (ältere Installer dort werden gelöscht),
#      danach Gegenprobe
#   6. Danach auf dem Server: bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh
#
# Aufruf – aus dem Projektordner heraus:
#     cd ~/Electron/Fundus
#     SFTP_PASS='geheim' ./tools/update_fundus.sh ~/Downloads/fundus_v1_0_0_2.zip
#
# Optionen (Reihenfolge egal):
#     SFTP_PASS=<passwort>   Passwort (ohne: verdeckte Abfrage; leer = SSH-Schlüssel)
#     SFTP_USER=…  SFTP_URL=host[:port]/pfad   anderer Benutzer bzw. Zielordner (Standard …/Downloads)
#     --no-composer          PHP-Bibliotheken nicht holen (vendor/ bleibt, wie es ist)
#     --no-upload            nur das Projekt aktualisieren und den Installer bauen
#     --upload-only          Projekt nicht anfassen, nur aus dem Projektstand den Installer bauen und hochladen
#     --init                 aktuellen Ordner als neues Projekt einrichten
#     --no-notify            keine Meldung am Ende
#     -h, --help             Hilfe
#
# Meldung am Ende: Mitteilung auf dem Mac und Push aufs iPhone über ntfy
# (Thema: FD_NTFY_TOPIC=…, Server: FD_NTFY_URL=…, abschalten: --no-notify oder FD_NTFY_TOPIC=).
#
# Voraussetzungen: lftp (brew install lftp), composer (brew install composer)
#

set -euo pipefail

# Version dieses Skripts = Version des Pakets, mit dem es kam (bei jeder Auslieferung mit hochzählen;
# das Skript prüft, dass sie zur App-Version im Paket passt).
SCRIPT_VERSION="1.1.1.134"
vtxt() { if [[ "$1" =~ ^([0-9]+\.[0-9]+\.[0-9]+)\.([0-9]+)$ ]]; then echo "${BASH_REMATCH[1]} (${BASH_REMATCH[2]})"; else echo "$1"; fi; }
script_ver() { sed -n 's/^SCRIPT_VERSION="\(.*\)".*/\1/p' "$1" 2>/dev/null | head -1 || true; }

# ===== AUS EINER KOPIE LAUFEN ================================================
# Das Skript aktualisiert tools/ – also sich selbst. Bash liest Skripte fortlaufend von der
# Platte; deshalb einmal nach /tmp kopieren und von dort starten (wie bei MiniMark).
if [ -z "${FD_AUS_KOPIE:-}" ]; then
    _k="$(mktemp "${TMPDIR:-/tmp}/update_fundus.XXXXXX")" || _k=""
    if [ -n "$_k" ] && cat "${BASH_SOURCE[0]}" >"$_k"; then
        FD_AUS_KOPIE=1 FD_KOPIE_PFAD="$_k" FD_SELF="$0" exec bash "$_k" "$@"
    fi
    rm -f "$_k"
fi

TMP=""; STAGE=""
FD_NTFY_TOPIC="${FD_NTFY_TOPIC-mein-ntfy-thema}"
FD_NTFY_URL="${FD_NTFY_URL:-https://ntfy.sh}"
NOTIFY=1; FD_ERR=""; PROJ_OK=""; VENDOR_OK=""; UPLOAD_OK=""
notify_end() {
    local rc="$1" ok=1 parts="" t prio tags title
    [ "$NOTIFY" = "1" ] || return 0
    stat_part() { case "$2" in 1) parts="$parts$1 ✓  " ;; 0) parts="$parts$1 ✗  "; ok=0 ;; esac; }
    stat_part "Project" "$PROJ_OK"; stat_part "Libraries" "$VENDOR_OK"; stat_part "Server" "$UPLOAD_OK"
    [ "$rc" = "0" ] || ok=0
    title="Fundus $(vtxt "${V_APP:-$SCRIPT_VERSION}")"
    if [ "$ok" = "1" ]; then t="Done. ${parts}${FD_TOOLS_MSG:+ – $FD_TOOLS_MSG}"; prio=3; tags="white_check_mark"
        [ -z "${FD_TOOLS_MSG:-}" ] || { prio=4; tags="warning"; }
    elif [ "$rc" = "130" ]; then t="Cancelled. ${parts}"; prio=3; tags="stop_sign"
    else t="FAILED. ${FD_ERR:+$FD_ERR  }${parts}"; prio=4; tags="x"; fi
    t="${t%"${t##*[![:space:]]}"}"
    if [ "$(uname)" = "Darwin" ]; then
        local esc="${t//\\/\\\\}"; esc="${esc//\"/\\\"}"
        osascript -e "display notification \"$esc\" with title \"$title\" sound name \"$([ "$ok" = 1 ] && echo Glass || echo Basso)\"" >/dev/null 2>&1 || true
    fi
    if [ -n "$FD_NTFY_TOPIC" ] && command -v curl >/dev/null 2>&1; then
        curl -s -m 10 -H "Title: $title" -H "Tags: $tags" -H "Priority: $prio" \
             --data-binary "$t" "$FD_NTFY_URL/$FD_NTFY_TOPIC" >/dev/null 2>&1 || true
    fi
}
cleanup() {
    local rc=$?
    set +eu
    trap '' INT TERM HUP
    notify_end "$rc"
    [ -z "$TMP" ] || rm -rf "$TMP"
    [ -z "$STAGE" ] || rm -rf "$STAGE"
    [ -z "${FD_KOPIE_PFAD:-}" ] || rm -f "$FD_KOPIE_PFAD"
}
trap cleanup EXIT

die() { FD_ERR="$*"; echo "ERROR: $*" >&2; exit 1; }
say() { echo "$*"; }
# how to add a missing tool on this computer (macOS: Homebrew, Linux: apt)
inst_hint() { if [ "$(uname)" = "Darwin" ]; then echo "brew install $1"; else echo "sudo apt install $2"; fi; }
hr()  { echo; if [ -t 1 ]; then printf '%s=== %s ===%s\n' $'\033[30;48;5;214m' "$*" $'\033[0m'; else echo "=== $* ==="; fi; }
echo "update_fundus.sh v$(vtxt "$SCRIPT_VERSION")${FD_AUS_PAKET:+  (restarted with the version from the package)}"

usage() {
    local n; n="$(basename "${FD_SELF:-$0}")"
    cat <<EOF
Fundus: update the project from a package, fetch the PHP libraries, build the installer
(one file: fundus_installer_vX_Y_Z_B.sh) and upload it to the server.

Usage (in the project folder, e.g. ~/Electron/Fundus):
  [SFTP_PASS=…] ./tools/$n [options] <fundus_vX_Y_Z_B.zip | folder>

Options:
  --no-composer       do not fetch PHP libraries (vendor/ stays as it is)
  --no-upload         upload nothing (the installer is built anyway)
  --upload-only       do not update the project, only build and upload the installer (package only for the version check)
  --init              set up the current folder as a new project
  --no-notify         no notification or push at the end
  -h, --help          this help

Server:
  SFTP_PASS=…         password (without: hidden prompt; Enter = SSH key)
  SFTP_USER=…         user (default: BENUTZER)
  SFTP_URL=…          host[:port]/path (default: server.example.com:22/home/BENUTZER/Downloads)

Then on the server:
  ssh mein-server, bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh   (asks for sudo if not root)

On another server: just copy fundus_installer_vX_Y_Z_B.sh there and run it the same way.

Examples:
  SFTP_PASS='secret' ./tools/$n ~/Downloads/fundus_v1_0_0_2.zip
  ./tools/$n --no-upload ~/Downloads/fundus_v1_0_0_2.zip
EOF
}

# --- Parameter -----------------------------------------------------------------
SFTP_URL="${SFTP_URL:-server.example.com:22/home/BENUTZER/Downloads}"
SFTP_USER="${SFTP_USER:-BENUTZER}"
SFTP_PASS="${SFTP_PASS:-}"
SRC_ARG=""; COMPOSER=1; UPLOAD=1; ONLYUP=0; INIT=0
for a in "$@"; do
    case "$a" in
        SFTP_PASS=*) SFTP_PASS="${a#SFTP_PASS=}" ;;
        SFTP_USER=*) SFTP_USER="${a#SFTP_USER=}" ;;
        SFTP_URL=*)  SFTP_URL="${a#SFTP_URL=}" ;;
        --no-composer) COMPOSER=0 ;;
        --no-upload)   UPLOAD=0 ;;
        --upload-only) ONLYUP=1 ;;
        --init)        INIT=1 ;;
        --no-notify)   NOTIFY=0 ;;
        -h|--help)     NOTIFY=0; usage; exit 0 ;;
        -*)            die "unknown option: $a  (all options: --help)" ;;
        *)  [ -z "$SRC_ARG" ] || die "more than one package given: $SRC_ARG and $a"
            SRC_ARG="$a" ;;
    esac
done
[ -n "$SRC_ARG" ] || { NOTIFY=0; usage >&2; exit 1; }
[ "$ONLYUP" = 0 ] || [ "$UPLOAD" = 1 ] || die "--upload-only and --no-upload exclude each other"
[ -e "$SRC_ARG" ] || die "not found: $SRC_ARG"
SRC_ARG="$(cd "$(dirname "$SRC_ARG")" && pwd)/$(basename "$SRC_ARG")"

# --- Projekt = aktueller Ordner --------------------------------------------------
ROOT="$(pwd)"
is_project() { [ -f "$1/appinfo/info.xml" ] && grep -q '<id>fundus</id>' "$1/appinfo/info.xml"; }
if ! is_project "$ROOT"; then
    [ "$INIT" -eq 1 ] || die "no Fundus project in the current folder:
       $ROOT
       Either change to the project folder (~/Electron/Fundus), or set up a new
       project here with:  ./tools/$(basename "${FD_SELF:-$0}") --init \"$SRC_ARG\""
    say "Setting up a new project in: $ROOT"
fi

# --- Paket bereitstellen -----------------------------------------------------------
if [ -d "$SRC_ARG" ]; then
    PKG="$SRC_ARG"
else
    TMP="$(mktemp -d)"
    unzip -q "$SRC_ARG" -d "$TMP" || die "ZIP could not be unpacked: $SRC_ARG"
    PKG="$TMP/fundus"
    if ! is_project "$PKG"; then
        FOUND="$(find "$TMP" -maxdepth 3 -type f -path '*/appinfo/info.xml' | head -1 || true)"
        [ -n "$FOUND" ] || die "not a Fundus package (appinfo/info.xml missing): $SRC_ARG"
        PKG="$(cd "$(dirname "$FOUND")/.." && pwd)"
    fi
fi
is_project "$PKG" || die "not a Fundus package (appinfo/info.xml with <id>fundus</id> missing)"
[ "$PKG" != "$ROOT" ] || die "package and project are the same folder"

# --- Mit dem update_fundus.sh AUS DEM PAKET weiterlaufen ---------------------------------
NEU_SKRIPT="$PKG/tools/update_fundus.sh"
if [ -z "${FD_AUS_PAKET:-}" ] && [ -f "$NEU_SKRIPT" ] && ! cmp -s "$NEU_SKRIPT" "${FD_KOPIE_PFAD:-${BASH_SOURCE[0]}}"; then
    _n="$(mktemp "${TMPDIR:-/tmp}/update_fundus.XXXXXX")"
    cat "$NEU_SKRIPT" >"$_n"
    say "The package holds update_fundus.sh v$(vtxt "$(script_ver "$NEU_SKRIPT")") (running: v$(vtxt "$SCRIPT_VERSION")) – restarting with the new version …"
    [ -z "$TMP" ] || rm -rf "$TMP"
    [ -z "${FD_KOPIE_PFAD:-}" ] || rm -f "$FD_KOPIE_PFAD"
    NOTIFY=0
    FD_AUS_PAKET=1 FD_AUS_KOPIE=1 FD_KOPIE_PFAD="$_n" exec bash "$_n" "$@"
fi

# --- Versionen: info.xml, js/fundus.js, js/app.js, Skript und ZIP-Name müssen passen ------------
V_APP="$(sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' "$PKG/appinfo/info.xml" | head -1 || true)"
V_JS="$(sed -n "s/^[[:space:]]*const VERSION = '\(.*\)';.*/\1/p" "$PKG/js/fundus.js" | head -1 || true)"
V_SCR="$(script_ver "$PKG/tools/update_fundus.sh")"
V_APPJS="$V_APP"
[ -f "$PKG/js/app.js" ] && V_APPJS="$(sed -n "s/^[[:space:]]*const VERSION = '\(.*\)';.*/\1/p" "$PKG/js/app.js" | head -1 || true)"
[ -n "$V_APP" ] || die "no version in appinfo/info.xml"
[ "$V_APP" = "$V_JS" ] && [ "$V_APP" = "$V_SCR" ] && [ "$V_APP" = "$V_APPJS" ] \
    || die "versions do not match: info.xml v$(vtxt "$V_APP"), js/fundus.js v$(vtxt "${V_JS:-?}"), js/app.js v$(vtxt "${V_APPJS:-?}"), update_fundus.sh v$(vtxt "${V_SCR:-?}")"
if [[ "$(basename "$SRC_ARG")" =~ _v([0-9]+)_([0-9]+)_([0-9]+)(_([0-9]+))? ]]; then
    V_ZIP="${BASH_REMATCH[1]}.${BASH_REMATCH[2]}.${BASH_REMATCH[3]}${BASH_REMATCH[5]:+.${BASH_REMATCH[5]}}"
    [ "$V_ZIP" = "$V_APP" ] || die "ZIP name says v$(vtxt "$V_ZIP"), the content is v$(vtxt "$V_APP")"
fi
V_OLD=""
if is_project "$ROOT"; then
    V_OLD="$(sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' "$ROOT/appinfo/info.xml" | head -1 || true)"
fi
vercmp() {
    local IFS=. i a b; local -a x y
    read -r -a x <<<"$1"; read -r -a y <<<"$2"
    for i in 0 1 2 3; do
        a="${x[$i]:-0}"; b="${y[$i]:-0}"
        if [ "$a" -lt "$b" ]; then echo -1; return; fi
        if [ "$a" -gt "$b" ]; then echo 1; return; fi
    done
    echo 0
}
if [ "$ONLYUP" = 0 ] && [ -n "$V_OLD" ] && [ "$(vercmp "$V_APP" "$V_OLD")" = "-1" ]; then
    echo "WARNING: the package (v$(vtxt "$V_APP")) is OLDER than the project (v$(vtxt "$V_OLD"))."
    if [ -t 0 ]; then
        read -r -p "Really go back to v$(vtxt "$V_APP")? [y/N] " _a
        case "$_a" in y|Y|yes|Yes|j|J|ja|Ja) ;; *) die "cancelled – nothing changed." ;; esac
    else
        die "going back only after confirmation in the terminal – nothing changed."
    fi
fi
if [ "$ONLYUP" = 1 ] && [ "$V_OLD" != "$V_APP" ]; then
    die "--upload-only: project is v$(vtxt "${V_OLD:-?}"), package v$(vtxt "$V_APP") – update without --upload-only first"
fi

say "Package : $SRC_ARG"
say "Project : $ROOT"
say "Version : ${V_OLD:+v$(vtxt "$V_OLD") → }v$(vtxt "$V_APP")"

# --- Werkzeuge: müssen Lesezeichen, Chrome-Erweiterung oder iPhone-Kurzbefehl neu eingerichtet werden? ---
# Fingerprints as the server computes them (lib/Service/Shortcut.php): the bookmarklet's code without
# comments and line breaks – a changed comment needs no new setup. Old = the project as last installed.
bm_code() { [ -f "$1/js/bookmarklet.js" ] && perl -0777 -pe 's{/\*.*?\*/}{}gs; s{^[ \t]*//[^\n]*$}{}mg; s/\s*\n\s*//g; s/^\s+|\s+$//g' "$1/js/bookmarklet.js"; }
fp_bm()  { bm_code "$1" | shasum | cut -c1-12; }
fp_ext() { { bm_code "$1"; for f in manifest.json background.js hook.js send.html send.js _locales/en/messages.json _locales/de/messages.json; do printf '\n'; cat "$1/extension/$f" 2>/dev/null; done; } | shasum | cut -c1-12; }
# the shortcut: the bookmarklet's code and how the shortcut is built (its name, its one action) –
# not the version number shown in it
fp_sc()  { { bm_code "$1"; sed -n -e '/function shortcutSource/,/^\t}/p' -e '/function plist/,$p' "$1/lib/Service/Shortcut.php" 2>/dev/null; grep -v 'Version' "$1/tools/make_shortcut.php" 2>/dev/null; } | shasum | cut -c1-12; }
TOOLS_NEW=()
if is_project "$ROOT" && command -v perl >/dev/null 2>&1; then
    [ "$(fp_bm "$ROOT")" = "$(fp_bm "$PKG")" ] || TOOLS_NEW+=("bookmark button \"Fundus+\" (Safari/Chrome on the Mac)")
    [ "$(fp_ext "$ROOT")" = "$(fp_ext "$PKG")" ] || TOOLS_NEW+=("Chrome extension \"Fundus+\"")
    [ "$(fp_sc "$ROOT")" = "$(fp_sc "$PKG")" ] || TOOLS_NEW+=("iPhone/iPad shortcut \"Fundus+\"")
    TOOLS_KNOWN=1
else
    TOOLS_KNOWN=0
fi

# --- 1. Projekt aktualisieren ---------------------------------------------------------
# Alles im Paket ist Projekt; vendor/ (composer) und composer.lock entstehen nur hier.
is_skipped() { case "$1" in vendor/*|shortcut/*|composer.lock|*.DS_Store) return 0 ;; esac; return 1; }
if [ "$ONLYUP" = 0 ]; then
    hr "Update project"
    CHANGED=0; NEW=0; GONE=0
    sync_file() {
        local rel="$1" src="$PKG/$1" dst="$ROOT/$1" t
        if [ -f "$dst" ] && cmp -s "$src" "$dst"; then return 0; fi
        mkdir -p "$(dirname "$dst")"
        t="$dst.new$$"
        cp "$src" "$t"
        case "$rel" in tools/*.sh) chmod +x "$t" ;; esac
        if [ -f "$dst" ]; then say "  COPIED       $rel"; CHANGED=$((CHANGED + 1))
        else                   say "  NEW          $rel"; NEW=$((NEW + 1)); fi
        mv -f "$t" "$dst"
    }
    while IFS= read -r f; do
        rel="${f#"$PKG"/}"
        is_skipped "$rel" && continue
        sync_file "$rel"
    done < <(cd "$PKG" && find . -type f | sed 's#^\./##' | sort | sed "s#^#$PKG/#")
    while IFS= read -r rel; do
        is_skipped "$rel" && continue
        case "$rel" in *.new[0-9]*) continue ;; esac
        if [ ! -f "$PKG/$rel" ]; then say "  ORPHANED     $rel  (no longer in the package – not uploaded)"; GONE=$((GONE + 1)); fi
    done < <(cd "$ROOT" && find . -type f -not -path './vendor/*' | sed 's#^\./##' | sort)
    say "  changed: $CHANGED   new: $NEW   orphaned: $GONE"
fi
PROJ_OK=1

# --- 2. PHP-Bibliotheken ----------------------------------------------------------------
if [ "$COMPOSER" = 1 ] && [ "$ONLYUP" = 0 ]; then
    hr "PHP libraries (composer)"
    if command -v composer >/dev/null 2>&1; then
        # composer.json names new libraries (e.g. 1.0.1.0: web page → Markdown): the old composer.lock
        # does not know them yet – then "update" once (it writes a new lock), otherwise "install".
        CMODE=install
        if [ -f "$ROOT/composer.lock" ] && ! (cd "$ROOT" && composer validate --no-check-publish --no-check-all --no-interaction >/dev/null 2>&1); then
            CMODE=update
        fi
        if [ -f "$ROOT/composer.lock" ] && [ "$CMODE" = install ]; then
            for pkg in $(sed -n '/"require"/,/}/s/^ *"\([a-z0-9_.-]*\/[a-z0-9_.-]*\)".*/\1/p' "$ROOT/composer.json"); do
                grep -q "\"name\": \"$pkg\"" "$ROOT/composer.lock" || CMODE=update
            done
        fi
        [ "$CMODE" = update ] && say "  new libraries in composer.json – composer update"
        if (cd "$ROOT" && composer "$CMODE" --no-dev --no-interaction --optimize-autoloader); then
            VENDOR_OK=1
        else
            VENDOR_OK=0; die "composer $CMODE failed"
        fi
    else
        VENDOR_OK=0
        say "  composer missing ($(inst_hint composer "composer php-cli")) – continuing without PDF text and word forms (German/English)."
    fi
fi
[ -f "$ROOT/vendor/autoload.php" ] && say "  vendor/ present – PDF text and word forms (German/English) active." \
    || say "  NOTE: vendor/ missing – PDFs found by name only, simple word forms."

# --- 2b. iPhone-Kurzbefehl -------------------------------------------------------------------
# The shortcut "Fundus+" (share menu of Safari) carries the bookmarklet's code. iOS takes
# shortcut files only signed, and only a Mac can sign: done here, kept in shortcut/ of the project
# (signed again only when it changed) and uploaded with the app – the app offers it in its account menu.
SC_NEW=""
SC_OUT="$ROOT/shortcut/fundus.shortcut"
if [ "$ONLYUP" = 0 ] && [ "$(uname)" = "Darwin" ]; then
    hr "iPhone shortcut \"Fundus+\""
    SC_MARK="$ROOT/shortcut/.source.sha"
    if ! command -v php >/dev/null 2>&1 || ! command -v shortcuts >/dev/null 2>&1; then
        say "  skipped: php or shortcuts missing."
    else
        SC_DIR="$(mktemp -d "${TMPDIR:-/tmp}/fundus-sc.XXXXXX")"
        # The first "shortcuts sign" after a while often fails: macOS starts its signing service and
        # asks Apple's server only then. So up to 4 tries, with a growing pause (3, 6, 10 s); the
        # last error message is kept for the note below.
        sc_sign() {
            local n=0 wait
            for wait in 0 3 6 10; do
                n=$((n + 1))
                if [ "$wait" -gt 0 ]; then
                    say "  signing: attempt $n in ${wait} s …"
                    sleep "$wait"
                fi
                rm -f "$2"
                if shortcuts sign -m anyone -i "$1" -o "$2" >/dev/null 2>"$SC_DIR/sign.err" && [ -s "$2" ]; then
                    return 0
                fi
            done
            return 1
        }
        SC_RAW="$SC_DIR/Fundus+.shortcut"
        # one shortcut for every server: it asks for the Nextcloud address when it is added on the iPhone
        if php "$ROOT/tools/make_shortcut.php" >"$SC_RAW"; then
            SC_SUM="$(shasum "$SC_RAW" | cut -d' ' -f1)"
            if [ -s "$SC_OUT" ] && [ "$(cat "$SC_MARK" 2>/dev/null || true)" = "$SC_SUM" ]; then
                say "  unchanged – uploaded along."
                echo '*' >"$ROOT/shortcut/target"
            elif mkdir -p "$ROOT/shortcut" "$SC_DIR/signed" && sc_sign "$SC_RAW" "$SC_DIR/signed/Fundus+.shortcut" \
                    && mv "$SC_DIR/signed/Fundus+.shortcut" "$SC_OUT"; then
                echo "$SC_SUM" >"$SC_MARK"
                echo '*' >"$ROOT/shortcut/target"   # for every server (the server offers it only then)
                SC_NEW=1
                say "  NEWLY signed – uploaded along. On the iPhone: Fundus app → account menu → load shortcut."
            else
                say "  signing failed (internet? Apple ID signed in?) – update continues$([ -s "$SC_OUT" ] && echo ' with the current shortcut')."
                [ -s "$SC_DIR/sign.err" ] && say "  macOS says: $(tail -n 2 "$SC_DIR/sign.err" | tr '\n' ' ')"
            fi
        else
            say "  shortcut could not be created – update continues."
        fi
        rm -rf "$SC_DIR"
    fi
fi

# --- 3. Installer bauen --------------------------------------------------------------------
# One file carries everything: tools/install_fundus.sh as its head (with the checksum and version
# filled in), then the app as tar.gz behind the line __FUNDUS_PAYLOAD__. The installer checks the
# checksum before it touches anything – a half-transferred file cannot install.
hr "Installer"
STAGE="$(mktemp -d)"
mkdir -p "$STAGE/fundus"
FILES=()
# Only what runs on the server: the project's notes (MEMORY/, *.md at the top: server name, user,
# internal address and port) and the Mac tools stay at home – a web server set up differently from
# Nextcloud's own rules could hand them out to anyone (pentest 1.0.4.8)
on_server() { case "$1" in MEMORY/*|*/MEMORY/*|tests/*|tools/update_fundus.sh|tools/install_fundus.sh|tools/make_shortcut.php|tools/publish_fundus.sh|tools/build_installer.sh|tools/repo/*) return 1 ;; */*) return 0 ;; *.md) return 1 ;; esac; return 0; }
while IFS= read -r rel; do on_server "$rel" && FILES+=("$rel"); done < <(cd "$PKG" && find . -type f -not -name '.DS_Store' | sed 's#^\./##' | sort)
if [ -d "$ROOT/vendor" ]; then
    while IFS= read -r rel; do FILES+=("$rel"); done < <(cd "$ROOT" && find vendor -type f -not -name '.DS_Store' | sort)
fi
# the signed iPhone shortcut (step 2b), if there
[ -s "$ROOT/shortcut/fundus.shortcut" ] && FILES+=("shortcut/fundus.shortcut")
[ -s "$ROOT/shortcut/target" ] && FILES+=("shortcut/target")   # for which server(s) it is made (PageController)
# from the project (equal to the package after step 1), so --upload-only takes the project's state
printf '%s\n' "${FILES[@]}" > "$STAGE/files.txt"
(cd "$ROOT" && tar -cf - -T "$STAGE/files.txt") | (cd "$STAGE/fundus" && tar -xf -) \
    || die "assembling the files failed"
# no macOS extras (._ files, extended attributes) in the archive
# (Mac tar would otherwise write them, e.g. the download quarantine, and GNU tar on the server
# warns about each one)
TAR_NOX=()
for o in --no-xattrs --no-mac-metadata --no-acls; do
    tar "$o" -cf /dev/null -C "$STAGE" fundus >/dev/null 2>&1 && TAR_NOX+=("$o")
done
COPYFILE_DISABLE=1 tar "${TAR_NOX[@]}" -czf "$STAGE/payload.tgz" -C "$STAGE" fundus || die "packing failed"
P_SHA="$(shasum -a 256 "$STAGE/payload.tgz" | cut -d' ' -f1)"
HEAD_SRC="$ROOT/tools/install_fundus.sh"
grep -q '^__FUNDUS_PAYLOAD__$' "$HEAD_SRC" || die "tools/install_fundus.sh without marker __FUNDUS_PAYLOAD__"
INST_NAME="fundus_installer_v${V_APP//./_}.sh"
INST_DIR="$(dirname "$SRC_ARG")"   # next to the ZIP (as a rule ~/Downloads)
INST="$INST_DIR/$INST_NAME"
{
    sed -e "s/^FD_PAYLOAD_SHA=\"\"$/FD_PAYLOAD_SHA=\"$P_SHA\"/" -e "s/^FD_PAYLOAD_VER=\"\"$/FD_PAYLOAD_VER=\"$V_APP\"/" "$HEAD_SRC"
    cat "$STAGE/payload.tgz"
} > "$INST.part" || die "installer could not be written: $INST"
grep -q "^FD_PAYLOAD_SHA=\"$P_SHA\"$" "$INST.part" || die "installer: checksum not filled in"
chmod +x "$INST.part" && mv -f "$INST.part" "$INST"
# older installers next to it are outdated (also those of the old name fundus_install_v…, up to 1.0.4.8)
for old in "$INST_DIR"/fundus_installer_v*.sh "$INST_DIR"/fundus_install_v*.sh; do [ "$old" = "$INST" ] || [ ! -f "$old" ] || rm -f "$old"; done
say "  $INST"
say "  ${#FILES[@]} files, $(du -h "$INST" | cut -f1 | tr -d ' ') – this one file installs Fundus on any server with Nextcloud."

# --- 4. Hochladen -------------------------------------------------------------------------
[ "$UPLOAD" = 1 ] || { say; say "Done (without upload)."; exit 0; }
hr "Server"
command -v lftp >/dev/null 2>&1 || die "lftp is not installed. Add it with:  $(inst_hint lftp lftp)"
HOSTP="${SFTP_URL%%/*}"
RPATH="${SFTP_URL#"$HOSTP"}"
RPATH="${RPATH%/}"
# the former target (…/Downloads/fundus): the installer goes into the folder above it
case "$RPATH" in */fundus) RPATH="${RPATH%/fundus}" ;; esac
[ -n "$RPATH" ] || die "SFTP_URL needs a target folder: host[:port]/path"
say "Target  : $SFTP_USER@$HOSTP:$RPATH/$INST_NAME"
if [ -z "$SFTP_PASS" ] && [ -t 0 ]; then
    read -r -s -p "SFTP password for $SFTP_USER@$HOSTP (empty = SSH key): " SFTP_PASS
    echo
fi
# Passwort über die Umgebung an lftp – so taucht es in keiner Befehlszeile auf.
LFTP_NET="set net:timeout 30; set net:max-retries 3; set net:reconnect-interval-base 5; set net:reconnect-interval-max 20; set sftp:auto-confirm yes;"
lftp_run() {
    if [ -n "$SFTP_PASS" ]; then
        LFTP_PASSWORD="$SFTP_PASS" lftp --env-password -u "$SFTP_USER" "sftp://$HOSTP" -e "$LFTP_NET $1"
    else
        lftp -u "$SFTP_USER," "sftp://$HOSTP" -e "$LFTP_NET $1"
    fi
}
# Under a temporary name first, renamed when complete; then older installers and the former upload
# folder (…/fundus, from before 1.0.2.84) go.
CMDS="set xfer:clobber yes; set cmd:fail-exit yes; mkdir -f -p \"$RPATH\"; cd \"$RPATH\"; put \"$INST\" -o \"$INST_NAME.part\"; rm -f \"$INST_NAME\"; mv \"$INST_NAME.part\" \"$INST_NAME\"; bye"
up_once() { lftp_run "$CMDS"; }
say "  transferring $(du -h "$INST" | cut -f1 | tr -d ' ') …"
if ! up_once; then
    say "  transfer aborted – second attempt …"
    sleep 3
    up_once || { UPLOAD_OK=0; die "transfer failed – see the lftp message above."; }
fi
# older installers on the server: remove (all but this one)
OLD_LIST="$(lftp_run "cd \"$RPATH\"; cls -1 fundus_installer_v*.sh; bye" 2>/dev/null || true)
$(lftp_run "cd \"$RPATH\"; cls -1 fundus_install_v*.sh; bye" 2>/dev/null || true)"   # also the old name (up to 1.0.4.8)
RMCMD=""
while IFS= read -r f; do
    f="$(basename "$f")"
    [ -n "$f" ] && [ "$f" != "$INST_NAME" ] && RMCMD="$RMCMD rm -f \"$f\";"
done <<<"$OLD_LIST"
lftp_run "cd \"$RPATH\"; $RMCMD rm -r -f fundus; bye" >/dev/null 2>&1 || true

# Gegenprobe: liegt der Installer vollständig auf dem Server (gleiche Größe)?
L_SIZE="$(wc -c <"$INST" | tr -d ' ')"
G_SIZE="$(lftp_run "cd \"$RPATH\"; du -b \"$INST_NAME\"; bye" 2>/dev/null | awk 'NR == 1 { print $1 }' || true)"
if [ "$G_SIZE" = "$L_SIZE" ]; then
    UPLOAD_OK=1
    say "  cross-check fine – the server holds $INST_NAME ($L_SIZE bytes)."
else
    UPLOAD_OK=0
    die "cross-check: on the server ${G_SIZE:+$G_SIZE bytes instead of $L_SIZE}${G_SIZE:-no $INST_NAME} – check the target folder (SFTP_URL)"
fi

say
# Tools to set up anew: a block that cannot be missed (red, framed), after the server install
banner() {
    local on='' off='' l
    if [ -t 1 ]; then on=$'\033[1;97;41m'; off=$'\033[0m'; fi
    echo
    printf '%s  %-74s  %s\n' "$on" "" "$off"
    # padded by characters, not bytes („“ • are several bytes)
    for l in "$@"; do printf '%s  %s%*s  %s\n' "$on" "$l" $((74 - ${#l} > 0 ? 74 - ${#l} : 0)) "" "$off"; done
    printf '%s  %-74s  %s\n' "$on" "" "$off"
    echo
}
if [ "${#TOOLS_NEW[@]}" -gt 0 ]; then
    B=("!!  SET UP AGAIN AFTER INSTALLING  !!" "")
    for t in "${TOOLS_NEW[@]}"; do B+=("  •  $t"); done
    B+=("" "Load: Fundus app → account menu, or Fundus page → ☰ → manage \"Fundus+\"."
        "Shortcut: first delete the old one in the Shortcuts app, then load it again."
        "Extension: unpack over the old folder, \"Reload\" in chrome://extensions."
        "Bookmark button: drag it into the bookmarks bar again, delete the old one.")
    banner "${B[@]}"
    FD_TOOLS_MSG="Set up again: ${TOOLS_NEW[*]}"
elif [ "$TOOLS_KNOWN" = 1 ]; then
    say "Bookmark button, Chrome extension and iPhone shortcut: unchanged – nothing to set up again."
fi
say "Done. Now install on the server:"
say "  ssh mein-server"
say "  bash ~/Downloads/$INST_NAME"
