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
# Nextcloud is found by itself (snap, or a normal installation under /var/www, /srv/www, …, or – when
# neither is there – a Nextcloud in Docker: All-in-One's "nextcloud-aio-nextcloud" or the one container
# with /var/www/html/occ); otherwise: --nextcloud=/path/to/nextcloud or --docker=CONTAINER.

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
  --docker=NAME     Nextcloud in this Docker container (found by itself for Nextcloud
                    All-in-One and when there is only one Nextcloud container).
  --index-now       After installing, process the indexing queue right away
                    (otherwise a 1-minute run, then cron does the rest).
  --ocr             Text recognition for scanned PDFs: install ocrmypdf and the German
                    language (apt) if missing, and set up the OCR service. Without this
                    option the service is set up or updated only if ocrmypdf is there.
  --no-ocr          Leave the OCR service alone.
  --remove-all      Remove Fundus completely: the app, all its database entries (index, filing,
                    favourites, mail accounts, settings of all users), its stored data and the
                    OCR service. Asks first. Your files stay, the folder /Fundus included.
  --yes             With --remove-all: do not ask.
  -h, --help        Show this help and exit.
EOF
}

NC_ARG=""
DOCKER_ARG=""
INDEX_NOW=0
OCR_MODE=auto
REMOVE_ALL=0
YES=0
for arg in "$@"; do
    case "$arg" in
        --index-now) INDEX_NOW=1 ;;
        --ocr) OCR_MODE=install ;;
        --no-ocr) OCR_MODE=off ;;
        --remove-all) REMOVE_ALL=1 ;;
        --yes) YES=1 ;;
        --nextcloud=*) NC_ARG="${arg#--nextcloud=}" ;;
        --docker=*) DOCKER_ARG="${arg#--docker=}" ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Unknown option: $arg"; usage; exit 1 ;;
    esac
done

# Needs root (the app folder belongs to root or the web server's user).
if [ "$(id -u)" != "0" ]; then
    if command -v sudo >/dev/null 2>&1; then
        echo "Fundus is $([ "$REMOVE_ALL" = 1 ] && echo removed || echo installed) as root – sudo will ask for the password."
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
NC=""; APPS=""; OCC_MODE=""; WEB_USER=""; DC=""
# Nextcloud in Docker (1.1.2.74): All-in-One's container by its fixed name, else the one running container
# that has Nextcloud's occ. Asked only when neither a snap nor a normal installation is found.
docker_find() {
    command -v docker >/dev/null 2>&1 || return 1
    if [ -n "$DOCKER_ARG" ]; then DC="$DOCKER_ARG"; return 0; fi
    if [ "$(docker inspect -f '{{.State.Running}}' nextcloud-aio-nextcloud 2>/dev/null)" = "true" ]; then
        DC=nextcloud-aio-nextcloud; return 0
    fi
    local found=() c
    for c in $(docker ps --format '{{.Names}}' 2>/dev/null); do
        docker exec "$c" test -f /var/www/html/occ >/dev/null 2>&1 && found+=("$c")
    done
    [ "${#found[@]}" -eq 1 ] && { DC="${found[0]}"; return 0; }
    [ "${#found[@]}" -gt 1 ] && fail "several Nextcloud containers (${found[*]}) – please specify one: --docker=NAME"
    return 1
}
if [ -n "$DOCKER_ARG" ]; then
    docker_find || fail "docker not found"
    docker exec "$DC" test -f /var/www/html/occ || fail "no Nextcloud in container $DC (/var/www/html/occ missing)"
    OCC_MODE=docker
elif [ -z "$NC_ARG" ] && command -v snap >/dev/null 2>&1 && snap list nextcloud >/dev/null 2>&1; then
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
        if [ "${#CANDS[@]}" -eq 0 ] && docker_find; then
            OCC_MODE=docker
        else
            [ "${#CANDS[@]}" -gt 0 ] || fail "Nextcloud not found – please specify: --nextcloud=/path/to/nextcloud (or --docker=CONTAINER)"
            [ "${#CANDS[@]}" -eq 1 ] || fail "several Nextclouds found (${CANDS[*]}) – please specify one: --nextcloud=/path"
            NC="${CANDS[0]}"
        fi
    fi
    if [ "$OCC_MODE" != docker ]; then
        OCC_MODE=php
        WEB_USER="$(stat -c '%U' "$NC/config/config.php" 2>/dev/null)"
        [ -n "$WEB_USER" ] && [ "$WEB_USER" != "root" ] || fail "owner of $NC/config/config.php could not be determined"
    fi
fi
if [ "$OCC_MODE" = docker ]; then
    NC=/var/www/html
    WEB_USER="$(docker exec "$DC" stat -c '%U' "$NC/config/config.php" 2>/dev/null)"
    [ -n "$WEB_USER" ] && [ "$WEB_USER" != "root" ] || WEB_USER=www-data
    WEB_GROUP="$(docker exec "$DC" stat -c '%G' "$NC/config/config.php" 2>/dev/null)"
    [ -n "$WEB_GROUP" ] && [ "$WEB_GROUP" != "root" ] || WEB_GROUP="$WEB_USER"
fi
# Commands inside the container (Docker) – on the server itself for the other kinds.
in_nc() { docker exec "$DC" "$@"; }
occ() {
    if [ "$OCC_MODE" = snap ]; then
        nextcloud.occ "$@"
    elif [ "$OCC_MODE" = docker ]; then
        docker exec --user "$WEB_USER" "$DC" php "$NC/occ" "$@"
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
if [ "$OCC_MODE" = docker ]; then
    # the writable app folder from Nextcloud's settings, read with the container's own PHP
    APPS="$(occ config:system:get apps_paths --output=json 2>/dev/null | docker exec -i "$DC" php -r '
        $p = json_decode(stream_get_contents(STDIN), true);
        foreach ((array)$p as $e) { if (!empty($e["writable"]) && !empty($e["path"])) { echo $e["path"]; break; } }' 2>/dev/null)"
    [ -n "$APPS" ] || { in_nc test -d "$NC/custom_apps" && APPS="$NC/custom_apps"; } || APPS="$NC/apps"
    in_nc test -d "$APPS" || fail "app folder $APPS not found in container $DC"
    cd /tmp || fail "/tmp not accessible"
else
    [ -d "$APPS" ] || fail "app folder $APPS not found"
    cd "$APPS" || fail "$APPS not accessible"
fi

# --- Remove everything (1.3.4.0, Jo) --------------------------------------------------------------
# The database part is a small app of its own (tools/remover), put in place for some seconds and called
# through occ: the same way for every database and every kind of installation, and it works without
# Fundus – also when only its tables are left. Every step can be repeated: after a failure just start again.
if [ "$REMOVE_ALL" = 1 ]; then
    # the app folders are named in full here: nothing below may ever run on an empty name
    [ -n "$APPS" ] && [ "$APPS" != / ] || fail "app folder not found"
    [ -f "$SRC/tools/remover/appinfo/info.xml" ] || fail "remover missing in this package"
    app_drop()  { if [ "$OCC_MODE" = docker ]; then in_nc rm -rf "$APPS/$1"; else rm -rf "${APPS:?}/$1"; fi; }
    echo "Remove Fundus completely"
    echo "  Nextcloud: $(case "$OCC_MODE" in snap) echo "Snap" ;; docker) echo "Docker container $DC (occ as $WEB_USER)" ;; *) echo "$NC (occ as $WEB_USER)" ;; esac)"
    echo
    echo "  This removes, for ALL users and for good:"
    echo "    - the app Fundus"
    echo "    - all its database entries: search index, filing binders and rules, favourites, tags kept by"
    echo "      Fundus, mail accounts, private area, all settings"
    echo "    - its stored data: stills of videos, recognised texts, album covers"
    echo "    - the OCR service on this server"
    echo "  This stays: all files of the users, notes and clips in the folder /Fundus included."
    echo
    if [ "$YES" != 1 ]; then
        [ -t 0 ] || fail "nobody there to ask – nothing removed. Without a question: --remove-all --yes"
        printf '  To go on, type REMOVE and press Enter: '
        read -r ANSWER
        [ "$ANSWER" = REMOVE ] || { echo "  Nothing removed."; exit 0; }
    fi

    hr "1/3 Switch Fundus off"
    # a running "occ fundus:index" would go on writing
    pkill -f "[f]undus:index" 2>/dev/null || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -f "[f]undus:index" >/dev/null 2>&1 || break; sleep 1; done
    pkill -9 -f "[f]undus:index" 2>/dev/null || true
    occ app:disable fundus || true   # not installed any more: the remover looks itself
    # the OCR service of this server, with its settings and waiting files
    if [ -f /etc/systemd/system/fundus-ocr.service ] || [ -d /etc/fundus-ocr ]; then
        step "OCR service …"
        if [ "$OCC_MODE" = snap ]; then OCR_OCC="nextcloud.occ"
        elif [ "$OCC_MODE" = docker ]; then OCR_OCC="docker exec --user $WEB_USER $DC php $NC/occ"
        else OCR_OCC="runuser -u $WEB_USER -- php $NC/occ"; fi
        if bash "$SRC/tools/ocr/fundus_ocr_setup.sh" --uninstall --occ "$OCR_OCC" >/tmp/fundus-ocr-remove.log 2>&1; then
            rm -rf /var/lib/fundus-ocr /var/lib/private/fundus-ocr /tmp/fundus-ocr-setup.log /tmp/fundus-ocr-remove.log
            ok "removed (ocrmypdf and ffmpeg stay – other programs may use them)"
        else
            echo "  ✗ OCR service: $(tail -n 1 /tmp/fundus-ocr-remove.log) – by hand: sudo systemctl disable --now fundus-ocr"
        fi
    fi

    hr "2/3 Remove the database entries"
    app_drop fundus_remover
    if [ "$OCC_MODE" = docker ]; then
        in_nc mkdir -p "$APPS/fundus_remover" && tar -C "$SRC/tools/remover" -cf - . | docker exec -i "$DC" tar -xf - -C "$APPS/fundus_remover" \
            && in_nc chown -R "$WEB_USER:$WEB_GROUP" "$APPS/fundus_remover" || fail "copying into the container failed – nothing removed yet, just start again"
    else
        cp -r "$SRC/tools/remover" "$APPS/fundus_remover" || fail "copying failed – nothing removed yet, just start again"
        chmod -R a+rX "$APPS/fundus_remover"
        [ -z "$WEB_USER" ] || chown -R "$WEB_USER:$(stat -c '%G' "$NC/config/config.php")" "$APPS/fundus_remover"
    fi
    if occ app:enable --force fundus_remover >/dev/null && occ fundus_remover:run; then
        app_drop fundus_remover
        ok "database clean"
    else
        occ app:disable fundus_remover >/dev/null 2>&1 || true
        app_drop fundus_remover
        fail "not everything could be removed (see above) – start again with --remove-all"
    fi

    hr "3/3 Remove the app"
    app_drop fundus || fail "folder $APPS/fundus could not be deleted – by hand: rm -rf $APPS/fundus"
    ok "$APPS/fundus deleted"
    if [ "$(occ config:system:get defaultapp 2>/dev/null | tr ',' '\n' | grep -cx fundus)" != 0 ]; then
        echo "  ! config.php still names Fundus as the start page (defaultapp) – change it there"
    fi
    echo
    echo "Done in $((SECONDS - T0)) s – Fundus is removed completely. The users' files are untouched."
    exit 0
fi

V_NEW="$(ver_of "$SRC")"
if [ "$OCC_MODE" = docker ]; then
    V_OLD="$(in_nc cat "$APPS/fundus/appinfo/info.xml" 2>/dev/null | sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' | head -1)"
else
    V_OLD="$(ver_of "$APPS/fundus")"
fi
NFILES="$(find "$SRC" -type f | wc -l | tr -d ' ')"
echo "Install Fundus"
echo "  Source   : $([ -n "$FD_PAYLOAD_SHA" ] && echo "installer $(basename "$SELF")" || echo "$SRC") ($NFILES files)"
echo "  Nextcloud: $(case "$OCC_MODE" in snap) echo "Snap" ;; docker) echo "Docker container $DC (occ as $WEB_USER)" ;; *) echo "$NC (occ as $WEB_USER)" ;; esac)"
echo "  Target   : $APPS/fundus$([ "$OCC_MODE" = docker ] && echo " (in the container)")"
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
if [ "$OCC_MODE" = docker ]; then
    if [ -n "$UNPACK" ] && [ ! -s "$SRC/shortcut/fundus.shortcut" ] && in_nc test -s "$APPS/fundus/shortcut/fundus.shortcut"; then
        mkdir -p "$SRC/shortcut" && docker cp "$DC:$APPS/fundus/shortcut/." "$SRC/shortcut/" >/dev/null 2>&1 \
            && echo "  Shortcut: the current one stays (package without shortcut)"
    fi
elif [ -n "$UNPACK" ] && [ ! -s "$SRC/shortcut/fundus.shortcut" ] && [ -s "$APPS/fundus/shortcut/fundus.shortcut" ]; then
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
if [ "$OCC_MODE" = docker ]; then
    if in_nc test -d "$APPS/fundus"; then
        step "disable app …"
        occ app:disable fundus || fail "app:disable failed – nothing changed"
        step "delete folder …"
        in_nc rm -rf "$APPS/fundus" || fail "old folder could not be deleted"
        ok "v$(vtxt "$V_OLD") removed"
    else
        ok "no old version present"
    fi
elif [ -d "fundus" ]; then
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
if [ "$OCC_MODE" = docker ]; then
    # into the container as one tar stream; there the files belong to the web server's user
    in_nc mkdir -p "$APPS/fundus" || fail "folder could not be made in the container"
    tar -C "$SRC" -cf - . | docker exec -i "$DC" tar -xf - -C "$APPS/fundus" || fail "copying into the container failed"
    in_nc rm -f "$APPS/fundus/.upload-complete"
    in_nc chown -R "$WEB_USER:$WEB_GROUP" "$APPS/fundus" || fail "owner could not be set in the container"
else
    cp -r "$SRC/" ./fundus || fail "copying failed"
    rm -f ./fundus/.upload-complete
    # a normal installation: the files belong to the web server's user, like the rest of Nextcloud
    [ -z "$WEB_USER" ] || chown -R "$WEB_USER:$(stat -c '%G' "$NC/config/config.php")" ./fundus
fi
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
if [ "$OCC_MODE" = docker ]; then
    # The container's PHP: php-fpm (All-in-One, the fpm images) reloads on USR2, Apache with mod_php
    # gracefully on USR1 – sent to its master process from here (the server sees the container's processes)
    PM="$(docker top "$DC" -eo pid,args 2>/dev/null | awk '/php-fpm: master/ {print $1; exit}')"
    if [ -n "$PM" ] && kill -USR2 "$PM" 2>/dev/null; then
        ok "PHP in the container reloaded"
    else
        # Apache images: the web server is the container's first process
        AM="$(docker inspect -f '{{.State.Pid}}' "$DC" 2>/dev/null)"
        case "$(cat "/proc/$AM/cmdline" 2>/dev/null | tr '\0' ' ')" in *apache2*|*httpd*) ;; *) AM="" ;; esac
        if [ -n "$AM" ] && kill -USR1 "$AM" 2>/dev/null; then
            ok "web server in the container reloaded"
        else
            echo "  ! PHP in the container not found – if the page shows old errors: restart the Nextcloud container"
            echo "    (All-in-One: in its interface \"Stop containers\", then \"Start containers\")"
        fi
    fi
elif command -v snap >/dev/null 2>&1 && snap list nextcloud >/dev/null 2>&1; then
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
    # 1.2.6.23 (Jo: "the server is there for Nextcloud alone – 4 GB of 16 GB is fine"); a 16 GB server
    # reports about 14.5 GB here, hence the lower threshold
    if [ -n "$MEM_KB" ] && [ "$MEM_KB" -ge 12000000 ]; then BP_WANT=4294967296    # >= 16 GB RAM: 4 GB
    elif [ -n "$MEM_KB" ] && [ "$MEM_KB" -ge 7500000 ]; then BP_WANT=2147483648    # >= 8 GB RAM: 2 GB
    elif [ -n "$MEM_KB" ] && [ "$MEM_KB" -ge 3700000 ]; then BP_WANT=1073741824    # >= 4 GB RAM: 1 GB
    fi
    if [ -z "$BP_NOW" ]; then
        echo "  ! value not readable – skipped (see docs/INSTALL.md, \"Fundus is slow?\")"
    elif [ "$BP_WANT" -gt 0 ] && [ "$BP_NOW" -lt "$BP_WANT" ]; then
        if nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = $BP_WANT" >/dev/null 2>&1; then
            ok "raised from $((BP_NOW / 1048576)) MB to $((BP_WANT / 1048576)) MB (permanently)"
        else
            echo "  ✗ raising not possible – by hand: see docs/INSTALL.md, \"Fundus is slow?\""
        fi
    else
        ok "$((BP_NOW / 1048576)) MB – fine"
    fi
fi
# Text recognition for scanned PDFs (1.1.1.76, Jo: no extra commands by hand): the small OCR
# service next to Nextcloud is set up or updated with every installation when ocrmypdf is on the
# server (with --ocr it is installed first). Its key stays; the admin switches OCR on in Nextcloud.
OCR_SETUP="$APPS/fundus/tools/ocr/fundus_ocr_setup.sh"
[ "$OCC_MODE" != docker ] || OCR_SETUP="$SRC/tools/ocr/fundus_ocr_setup.sh"   # runs on this server, from the unpacked copy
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
        # the page orientation model (1.2.6.53, Jo: a prescription scanned sideways became nonsense): tesseract-ocr-osd
        if ! tesseract --list-langs 2>/dev/null | grep -qx osd && command -v apt-get >/dev/null 2>&1; then
            step "OCR: install page orientation detection (tesseract-ocr-osd) …"
            DEBIAN_FRONTEND=noninteractive apt-get install -y -qq tesseract-ocr-osd >/dev/null \
                && ok "installed" || echo "  ✗ failed – by hand: sudo apt install tesseract-ocr-osd (scans lying sideways are then not turned)"
        fi
        step "OCR: set up or update the OCR service …"
        OCR_ARGS=()
        if [ "$OCC_MODE" = snap ]; then OCR_OCC="nextcloud.occ"
        elif [ "$OCC_MODE" = docker ]; then
            OCR_OCC="docker exec --user $WEB_USER $DC php $NC/occ"
            # the service runs on this server; the container reaches it at the gateway of its Docker network
            GW="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.Gateway}} {{end}}' "$DC" 2>/dev/null | awk '{print $1}')"
            if [ -n "$GW" ]; then OCR_ARGS=(--bind "$GW"); else echo "  ! Docker network gateway not found – OCR service on 172.17.0.1"; OCR_ARGS=(--bind 172.17.0.1); fi
        else OCR_OCC="runuser -u $WEB_USER -- php $NC/occ"; fi
        if bash "$OCR_SETUP" "${OCR_ARGS[@]}" --occ "$OCR_OCC" >/tmp/fundus-ocr-setup.log 2>&1; then
            ok "OCR service running – switch it on under Administration settings → Fundus → Text recognition"
            [ "$OCC_MODE" != docker ] || echo "    (listens on ${OCR_ARGS[1]}:8783 for the container – a firewall must let the container reach it)"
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
[ "$INDEX_NOW" = "1" ] || echo "Cron indexes whatever is still waiting in the background (every 5–10 minutes). Everything now: $(case "$OCC_MODE" in snap) echo nextcloud.occ ;; docker) echo "sudo docker exec --user $WEB_USER $DC php occ" ;; *) echo "sudo -u $WEB_USER php $NC/occ" ;; esac) fundus:index"
exit 0
# Below: the app (tar.gz), attached by update_fundus.sh – nothing may follow "exit 0" but this.
__FUNDUS_PAYLOAD__
