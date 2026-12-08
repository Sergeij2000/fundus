#!/bin/bash
# install_fundus.sh — installs or updates Fundus in a Nextcloud on this server.
#
# Two forms, same script:
#   - the installer built by update_fundus.sh on the Mac: ONE file, fundus_installer_vX_Y_Z_B.sh, that
#     carries the whole app (with its PHP libraries) after its last line:
#         bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh
#     That file alone is enough to install Fundus on any server with Nextcloud.
#   - tools/install_fundus.sh inside an unpacked app folder: installs that folder.
#
# Nextcloud is found by itself (snap, or a normal installation under /var/www, /srv/www, …);
# otherwise: --nextcloud=/path/to/nextcloud (the folder with occ).

# Filled in by update_fundus.sh when it builds the installer (empty: no app attached).
FD_PAYLOAD_SHA=""
FD_PAYLOAD_VER=""

SELF="$(readlink -f "${BASH_SOURCE[0]}" 2>/dev/null || echo "${BASH_SOURCE[0]}")"

usage() {
    cat <<EOF
Usage: bash $(basename "$SELF") [options]

Installs or updates Fundus${FD_PAYLOAD_VER:+ v$FD_PAYLOAD_VER} in the Nextcloud of this server (as root;
otherwise it asks for sudo).

Options:
  --nextcloud=PATH  Nextcloud folder (with occ), when it is not found by itself.
  --index-now       After installing, process the indexing queue right away
                    (otherwise a 1-minute run, then cron does the rest).
  --ocr             Text recognition for scanned PDFs: install ocrmypdf and the German
                    language (apt) if missing, and set up the OCR service. Without this
                    option the service is set up or updated only if ocrmypdf is there.
  --no-ocr          Leave the OCR service alone.
  -h, --help        Show this help and exit.
EOF
}

NC_ARG=""
INDEX_NOW=0
OCR_MODE=auto
for arg in "$@"; do
    case "$arg" in
        --index-now) INDEX_NOW=1 ;;
        --ocr) OCR_MODE=install ;;
        --no-ocr) OCR_MODE=off ;;
        --nextcloud=*) NC_ARG="${arg#--nextcloud=}" ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Unknown option: $arg"; usage; exit 1 ;;
    esac
done

# Needs root (the app folder belongs to root or the web server's user).
if [ "$(id -u)" != "0" ]; then
    if command -v sudo >/dev/null 2>&1; then
        echo "Fundus is installed as root – sudo will ask for the password."
        exec sudo bash "$SELF" "$@"
    fi
    echo "✗ ERROR: please run as root (e.g. after \"sudo su\")." >&2
    exit 1
fi

# --- Status output ------------------------------------------------------------
T0=$SECONDS
hr()   { echo; if [ -t 1 ]; then printf '%s=== %s ===%s\n' $'\033[30;48;5;214m' "$*" $'\033[0m'; else echo "=== $* ==="; fi; }
step() { echo "  → $*"; }
ok()   { echo "  ✓ $*"; }
fail() { echo "  ✗ ERROR: $*" >&2; exit 1; }
vtxt() { if [[ "$1" =~ ^([0-9]+\.[0-9]+\.[0-9]+)\.([0-9]+)$ ]]; then echo "${BASH_REMATCH[1]} (${BASH_REMATCH[2]})"; else echo "$1"; fi; }
ver_of() { sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' "$1/appinfo/info.xml" 2>/dev/null | head -1; }

# --- The app to install ---------------------------------------------------------
UNPACK=""
trap '[ -z "$UNPACK" ] || rm -rf "$UNPACK"' EXIT
if [ -n "$FD_PAYLOAD_SHA" ]; then
    # The app travels behind the marker line at the end of this file (a tar.gz).
    LINE="$(awk '/^__FUNDUS_PAYLOAD__$/ { print NR + 1; exit }' "$SELF")"
    [ -n "$LINE" ] || fail "installer damaged: app part missing"
    if command -v sha256sum >/dev/null 2>&1; then
        SUM="$(tail -n +"$LINE" "$SELF" | sha256sum | cut -d' ' -f1)"
    else
        SUM="$(tail -n +"$LINE" "$SELF" | shasum -a 256 | cut -d' ' -f1)"
    fi
    [ "$SUM" = "$FD_PAYLOAD_SHA" ] || fail "installer incomplete or damaged (checksum mismatch) – transfer it again"
    UNPACK="$(mktemp -d /tmp/fundus-install.XXXXXX)" || fail "kein Platz in /tmp"
    # Mac extras in the archive (attributes like the download quarantine) mean nothing here
    TAR_QUIET=()
    tar --help 2>/dev/null | grep -q -- '--warning' && TAR_QUIET=(--warning=no-unknown-keyword)
    tail -n +"$LINE" "$SELF" | tar "${TAR_QUIET[@]}" -xzf - -C "$UNPACK" || fail "app could not be unpacked (space in /tmp?)"
    SRC="$UNPACK/fundus"
else
    SRC="$(cd "$(dirname "$SELF")/.." && pwd)"
fi
[ -f "$SRC/appinfo/info.xml" ] && grep -q '<id>fundus</id>' "$SRC/appinfo/info.xml" \
    || fail "no Fundus app found ($SRC)"
[ -z "$FD_PAYLOAD_VER" ] || [ "$(ver_of "$SRC")" = "$FD_PAYLOAD_VER" ] || fail "installer damaged (version mismatch)"

# --- Find Nextcloud: its app folder and how to run occ ------------------------------
NC=""; APPS=""; OCC_MODE=""; WEB_USER=""
if [ -z "$NC_ARG" ] && command -v snap >/dev/null 2>&1 && snap list nextcloud >/dev/null 2>&1; then
    OCC_MODE=snap
    APPS="/var/snap/nextcloud/current/nextcloud/extra-apps"
else
    if [ -n "$NC_ARG" ]; then
        NC="${NC_ARG%/}"
        [ -f "$NC/occ" ] || fail "no Nextcloud in $NC (occ missing)"
    else
        CANDS=()
        for d in /var/www/nextcloud /var/www/html/nextcloud /var/www/html /srv/www/nextcloud /srv/www/htdocs/nextcloud \
                 /usr/share/nextcloud /usr/share/webapps/nextcloud /var/www/*/nextcloud /var/www/*; do
            [ -f "$d/occ" ] && [ -f "$d/config/config.php" ] || continue
            d="$(readlink -f "$d")"
            case " ${CANDS[*]} " in *" $d "*) ;; *) CANDS+=("$d") ;; esac
        done
        [ "${#CANDS[@]}" -gt 0 ] || fail "Nextcloud not found – please specify: --nextcloud=/path/to/nextcloud"
        [ "${#CANDS[@]}" -eq 1 ] || fail "several Nextclouds found (${CANDS[*]}) – please specify one: --nextcloud=/path"
        NC="${CANDS[0]}"
    fi
    OCC_MODE=php
    WEB_USER="$(stat -c '%U' "$NC/config/config.php" 2>/dev/null)"
    [ -n "$WEB_USER" ] && [ "$WEB_USER" != "root" ] || fail "owner of $NC/config/config.php could not be determined"
fi
occ() {
    if [ "$OCC_MODE" = snap ]; then
        nextcloud.occ "$@"
    elif command -v runuser >/dev/null 2>&1; then
        runuser -u "$WEB_USER" -- php "$NC/occ" "$@"
    else
        sudo -u "$WEB_USER" php "$NC/occ" "$@"
    fi
}
if [ "$OCC_MODE" = php ]; then
    # The writable app folder from Nextcloud's own settings (custom_apps as a rule).
    APPS="$(occ config:system:get apps_paths --output=json 2>/dev/null | php -r '
        $p = json_decode(stream_get_contents(STDIN), true);
        foreach ((array)$p as $e) { if (!empty($e["writable"]) && !empty($e["path"])) { echo $e["path"]; break; } }' 2>/dev/null)"
    [ -n "$APPS" ] || { [ -d "$NC/custom_apps" ] && APPS="$NC/custom_apps"; } || APPS="$NC/apps"
fi
[ -d "$APPS" ] || fail "app folder $APPS not found"
cd "$APPS" || fail "$APPS not accessible"

V_NEW="$(ver_of "$SRC")"
V_OLD="$(ver_of "$APPS/fundus")"
NFILES="$(find "$SRC" -type f | wc -l | tr -d ' ')"
echo "Install Fundus"
echo "  Source   : $([ -n "$FD_PAYLOAD_SHA" ] && echo "installer $(basename "$SELF")" || echo "$SRC") ($NFILES files)"
echo "  Nextcloud: $([ "$OCC_MODE" = snap ] && echo "Snap" || echo "$NC (occ as $WEB_USER)")"
echo "  Target   : $APPS/fundus"
if [ -n "$V_OLD" ]; then echo "  Version  : v$(vtxt "$V_OLD") → v$(vtxt "$V_NEW")"; else echo "  Version  : v$(vtxt "$V_NEW") (first installation)"; fi
if [ -f "$SRC/vendor/autoload.php" ]; then
    echo "  PHP libraries: included (PDF text, German and English word forms)"
else
    echo "  PHP libraries: MISSING – PDFs by name only, simple word forms"
fi

# From here on Fundus does not notice file changes until it is active again; remember when that
# began (with a few seconds' margin) to catch up afterwards.
T_START=$(( $(date +%s) - 5 ))

# A package built without a Mac (remote build, 1.1.1.108) carries no signed iPhone shortcut – only a
# Mac can sign it. Then the one installed so far stays (it changes rarely; the build says when).
if [ -n "$UNPACK" ] && [ ! -s "$SRC/shortcut/fundus.shortcut" ] && [ -s "$APPS/fundus/shortcut/fundus.shortcut" ]; then
    mkdir -p "$SRC/shortcut" && cp -p "$APPS/fundus/shortcut/"* "$SRC/shortcut/" 2>/dev/null \
        && echo "  Shortcut: the current one stays (package without shortcut)"
fi

hr "1/4 Remove old version"
# A running "occ fundus:index" would go on with the OLD code (and hold the indexing lock): stop it.
if pgrep -f "[f]undus:index" >/dev/null 2>&1; then
    step "stop running indexing (fundus:index) …"
    if [ "$(id -u)" = "0" ]; then pkill -f "[f]undus:index"; else sudo pkill -f "[f]undus:index"; fi
    for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -f "[f]undus:index" >/dev/null 2>&1 || break; sleep 1; done
    if pgrep -f "[f]undus:index" >/dev/null 2>&1; then
        if [ "$(id -u)" = "0" ]; then pkill -9 -f "[f]undus:index"; else sudo pkill -9 -f "[f]undus:index"; fi
    fi
    ok "stopped"
fi
if [ -d "fundus" ]; then
    step "disable app …"
    occ app:disable fundus || fail "app:disable failed – nothing changed"
    step "delete folder …"
    rm -R fundus/ || fail "old folder could not be deleted"
    ok "v$(vtxt "$V_OLD") removed"
else
    ok "no old version present"
fi

hr "2/4 Copy new version"
step "copying $NFILES files …"
cp -r "$SRC/" ./fundus || fail "copying failed"
rm -f ./fundus/.upload-complete
# a normal installation: the files belong to the web server's user, like the rest of Nextcloud
[ -z "$WEB_USER" ] || chown -R "$WEB_USER:$(stat -c '%G' "$NC/config/config.php")" ./fundus
ok "copied to $APPS/fundus"

hr "3/4 Enable app"
step "app:enable (creates the tables the first time; a database update can take a few minutes) …"
occ app:enable fundus || fail "app:enable failed"
V_NOW="$(occ app:list --output=json 2>/dev/null | grep -o '"fundus":"[^"]*"' | head -1 | sed 's/.*:"\(.*\)"/\1/')"
if [ -n "$V_NOW" ]; then ok "active, Nextcloud reports v$(vtxt "$V_NOW")"; else ok "active"; fi
# when it was installed – shown in Administration settings → Fundus (1.1.2.1)
occ config:app:set fundus installed_at --value="$(date +%s)" >/dev/null 2>&1 || true
# PHP keeps compiled code in memory (OPcache). Without a restart the web server may go on
# running the OLD app code for a long time, while occ (and the database) already use the new one.
step "restart PHP so the new version also runs in the browser …"
if command -v snap >/dev/null 2>&1 && snap list nextcloud >/dev/null 2>&1; then
    snap restart nextcloud.php-fpm >/dev/null 2>&1 && ok "PHP restarted (a few seconds of interruption)" \
        || echo "  ✗ PHP restart failed – please run: sudo snap restart nextcloud.php-fpm"
else
    PHPFPM="$(systemctl list-units --type=service --no-legend 2>/dev/null | awk '{print $1}' | grep -m1 -E '^php.*fpm')"
    if [ -n "$PHPFPM" ]; then
        systemctl reload "$PHPFPM" && ok "$PHPFPM reloaded" || echo "  ✗ reloading $PHPFPM failed"
    else
        echo "  ! PHP service not found – if the page shows old errors: restart web server/PHP"
    fi
fi
# MySQL's memory for tables ("buffer pool"). The snap default is 128 MB – far too little for
# Nextcloud's file list plus Fundus' index (~400 MB): MySQL then reads and writes the disk for
# almost every change, and indexing crawls (measured 25.11.2026: 21 → 80+ files/min).
# Raised once, kept by MySQL itself (SET PERSIST, survives restarts); never lowered.
# Details and how to undo it: README.md, "MySQL memory".
if command -v nextcloud.mysql-client >/dev/null 2>&1; then
    step "check MySQL memory for tables …"
    BP_NOW="$(nextcloud.mysql-client -N -e 'SELECT @@innodb_buffer_pool_size' 2>/dev/null | tr -dc '0-9')"
    MEM_KB="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo 2>/dev/null)"
    BP_WANT=0
    if [ -n "$MEM_KB" ] && [ "$MEM_KB" -ge 7500000 ]; then BP_WANT=2147483648      # >= 8 GB RAM: 2 GB
    elif [ -n "$MEM_KB" ] && [ "$MEM_KB" -ge 3700000 ]; then BP_WANT=1073741824    # >= 4 GB RAM: 1 GB
    fi
    if [ -z "$BP_NOW" ]; then
        echo "  ! value not readable – skipped (see docs/SERVER.md, \"MySQL memory\")"
    elif [ "$BP_WANT" -gt 0 ] && [ "$BP_NOW" -lt "$BP_WANT" ]; then
        if nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = $BP_WANT" >/dev/null 2>&1; then
            ok "raised from $((BP_NOW / 1048576)) MB to $((BP_WANT / 1048576)) MB (permanently)"
        else
            echo "  ✗ raising not possible – by hand: see docs/SERVER.md, \"MySQL memory\""
        fi
    else
        ok "$((BP_NOW / 1048576)) MB – fine"
    fi
fi
# Text recognition for scanned PDFs (1.1.1.76, Jo: no extra commands by hand): the small OCR
# service next to Nextcloud is set up or updated with every installation when ocrmypdf is on the
# server (with --ocr it is installed first). Its key stays; the admin switches OCR on in Nextcloud.
OCR_SETUP="$APPS/fundus/tools/ocr/fundus_ocr_setup.sh"
if [ "$OCR_MODE" != "off" ] && [ -f "$OCR_SETUP" ]; then
    if [ "$OCR_MODE" = "install" ] && ! command -v ocrmypdf >/dev/null 2>&1; then
        if command -v apt-get >/dev/null 2>&1; then
            step "OCR: install ocrmypdf and German (apt) …"
            DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ocrmypdf tesseract-ocr-deu qpdf >/dev/null \
                && ok "installed" || echo "  ✗ installation failed – by hand: sudo apt install ocrmypdf tesseract-ocr-deu qpdf"
        else
            echo "  ! OCR: no apt – please install ocrmypdf with the server's package manager"
        fi
    fi
    if command -v ocrmypdf >/dev/null 2>&1; then
        # German is the default language of the admin page: there it must be
        if ! tesseract --list-langs 2>/dev/null | grep -qx deu && command -v apt-get >/dev/null 2>&1; then
            step "OCR: install German language (tesseract-ocr-deu) …"
            DEBIAN_FRONTEND=noninteractive apt-get install -y -qq tesseract-ocr-deu >/dev/null \
                && ok "installed" || echo "  ✗ failed – by hand: sudo apt install tesseract-ocr-deu"
        fi
        step "OCR: set up or update the OCR service …"
        if [ "$OCC_MODE" = snap ]; then OCR_OCC="nextcloud.occ"; else OCR_OCC="runuser -u $WEB_USER -- php $NC/occ"; fi
        if bash "$OCR_SETUP" --occ "$OCR_OCC" >/tmp/fundus-ocr-setup.log 2>&1; then
            ok "OCR service running – switch it on under Administration settings → Fundus → Text recognition"
        else
            echo "  ✗ OCR service: $(tail -n 1 /tmp/fundus-ocr-setup.log) (full log: /tmp/fundus-ocr-setup.log)"
        fi
    elif [ "$OCR_MODE" = "auto" ]; then
        echo "  · OCR for scanned PDFs (optional): run this installer with --ocr"
    fi
fi
# Catch up on what happened while Fundus was off: files written meanwhile, and index entries
# whose file was deleted, moved or renamed meanwhile (not needed on a first install).
if [ -n "$V_OLD" ]; then
    step "catch up on changes made during installation …"
    occ fundus:scan --all --since="$T_START" --check && ok "caught up – will be indexed shortly" \
        || echo "  ✗ catching up failed – later: occ fundus:scan --all --check"
fi

hr "4/4 Status"
occ fundus:status
echo
if [ "$INDEX_NOW" = "1" ]; then
    step "process the queue now (--index-now) …"
    occ fundus:index
else
    # A short run right away: one-time repairs of the new version (re-reading files) start at the
    # beginning of a run – otherwise they wait 5–10 minutes for cron. Cron does the rest.
    step "short indexing run (at most 1 minute, cron does the rest) …"
    # --wait=0: a cron run already reading is not waited for (it goes on in the background anyway)
    occ fundus:index --minutes=1 --wait=0 | tail -n 3
fi

echo
echo "Done in $((SECONDS - T0)) s – Fundus v$(vtxt "$V_NEW") is installed."
[ "$INDEX_NOW" = "1" ] || echo "Cron indexes whatever is still waiting in the background (every 5–10 minutes). Everything now: $([ "$OCC_MODE" = snap ] && echo nextcloud.occ || echo "sudo -u $WEB_USER php $NC/occ") fundus:index"
exit 0
# Below: the app (tar.gz), attached by update_fundus.sh – nothing may follow "exit 0" but this.
__FUNDUS_PAYLOAD__
