#!/usr/bin/env bash
#
# Fundus – Paket für den Nextcloud-App-Store bauen (Mac)
#
#   Nur Versionen X.Y.Z.0 gehen in den Store, dort als X.Y.Z (die Builds > 0 bleiben lokal).
#
#   1. kopiert die App ohne Arbeitsdateien (MEMORY/, SESSION.md, KONZEPT.md, INSTALL.md, tools/,
#      extension/) in einen Bauordner
#   2. schreibt dort die Version dreistellig (info.xml und die Versionsnummer in den Skripten)
#   3. holt die PHP-Bibliotheken (composer install --no-dev) und nimmt den iPhone-Kurzbefehl mit
#   4. signiert die App (appinfo/signature.json, wie „occ integrity:sign-app“) und prüft die Signatur
#   5. packt fundus-X.Y.Z.tar.gz und berechnet die Signatur für das Hochladen in den Store
#
# Aufruf – aus dem Projektordner heraus:
#     cd ~/Electron/Fundus
#     ./tools/make_release.sh            Paket bauen
#     ./tools/make_release.sh --csr      einmalig: Schlüssel und Zertifikatsanfrage erzeugen
#
# Schlüssel und Zertifikat liegen in ~/.nextcloud/certificates/ (fundus.key, fundus.crt).
# Voraussetzungen: php, composer, openssl (auf dem Mac vorhanden bzw. brew install composer)
#

set -euo pipefail

APP=fundus
CERTS="${FD_CERTS:-$HOME/.nextcloud/certificates}"   # FD_CERTS, FD_CACHE: set by the GitHub action
CACHE="${FD_CACHE:-$HOME/.cache/fundus-release}"
OUTDIR="${OUTDIR:-$HOME/Downloads}"

say() { printf '%s\n' "$*"; }
die() { printf 'FEHLER: %s\n' "$*" >&2; exit 1; }

ROOT="$(pwd)"
[ -f "$ROOT/appinfo/info.xml" ] && grep -q "<id>$APP</id>" "$ROOT/appinfo/info.xml" || die "bitte im Fundus-Projektordner aufrufen"

# --- einmalig: Schlüssel und Zertifikatsanfrage -------------------------------------
if [ "${1:-}" = "--csr" ]; then
    mkdir -p "$CERTS"
    [ -f "$CERTS/$APP.key" ] && die "$CERTS/$APP.key gibt es schon – nicht überschrieben"
    openssl req -nodes -newkey rsa:4096 -keyout "$CERTS/$APP.key" -out "$CERTS/$APP.csr" -subj "/CN=$APP"
    chmod 600 "$CERTS/$APP.key"
    say ""
    say "Erzeugt: $CERTS/$APP.key (geheim halten, nie weitergeben) und $CERTS/$APP.csr"
    say "Nächster Schritt: $APP.csr als $APP/$APP.csr per Pull Request bei"
    say "  https://github.com/nextcloud/app-certificate-requests einreichen."
    say "Das zurückkommende Zertifikat als $CERTS/$APP.crt speichern."
    exit 0
fi

# --- Version ---------------------------------------------------------------------------------
V4="$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' "$ROOT/appinfo/info.xml" | head -1)"
[[ "$V4" =~ ^([0-9]+\.[0-9]+\.[0-9]+)\.([0-9]+)$ ]] || die "Version $V4 ist nicht vierstellig"
V3="${BASH_REMATCH[1]}"
[ "${BASH_REMATCH[2]}" = 0 ] || die "Version $V4: nur Versionen X.Y.Z.0 gehen in den Store"
[ -f "$CERTS/$APP.key" ] || die "kein Schlüssel $CERTS/$APP.key – erst: ./tools/make_release.sh --csr"
[ -f "$CERTS/$APP.crt" ] || die "kein Zertifikat $CERTS/$APP.crt – kommt nach dem Pull Request zurück"
for c in php composer openssl tar; do command -v "$c" >/dev/null 2>&1 || die "$c fehlt"; done

# --- 1. Bauordner ----------------------------------------------------------------------------
BUILD="$(mktemp -d "${TMPDIR:-/tmp}/fundus-release.XXXXXX")"
trap 'rm -rf "$BUILD"' EXIT
DST="$BUILD/$APP"
mkdir -p "$DST"
say "Fundus v$V4 → Store-Version $V3"
(cd "$ROOT" && find . -type f \
    -not -path './.git/*' -not -path './vendor/*' -not -path './MEMORY/*' -not -path './tools/*' \
    -not -path './extension/*' -not -name 'SESSION.md' -not -name 'KONZEPT.md' -not -name 'INSTALL.md' \
    -not -name '.DS_Store' -not -name 'composer.lock' -not -name '*.new[0-9]*' -not -path './shortcut/.source.sha' \
    | sed 's#^\./##') | while IFS= read -r f; do
    mkdir -p "$DST/$(dirname "$f")"
    cp -p "$ROOT/$f" "$DST/$f"
done
[ -f "$DST/shortcut/fundus.shortcut" ] || say "  Hinweis: kein iPhone-Kurzbefehl im Projekt (shortcut/) – erst ./tools/update_fundus.sh laufen lassen"

# --- 2. Version dreistellig ------------------------------------------------------------------
sed -i '' "s:<version>$V4</version>:<version>$V3</version>:" "$DST/appinfo/info.xml" 2>/dev/null \
    || sed -i "s:<version>$V4</version>:<version>$V3</version>:" "$DST/appinfo/info.xml"
for js in js/app.js js/fundus.js; do
    sed -i '' "s/const VERSION = '$V4'/const VERSION = '$V3'/" "$DST/$js" 2>/dev/null \
        || sed -i "s/const VERSION = '$V4'/const VERSION = '$V3'/" "$DST/$js"
    grep -q "const VERSION = '$V3'" "$DST/$js" || die "Versionsnummer in $js nicht gefunden"
done

# --- 3. PHP-Bibliotheken -------------------------------------------------------------------
say "PHP-Bibliotheken …"
[ -f "$ROOT/composer.lock" ] && cp "$ROOT/composer.lock" "$DST/"
(cd "$DST" && composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction --quiet)
rm -f "$DST/composer.lock"
# only what runs: no tests, samples, docs or version control of the libraries (their licences stay)
find "$DST/vendor" -depth -type d \( -name .git -o -name .github -o -iname tests -o -iname test -o -iname samples \
    -o -iname docs -o -iname doc -o -name dev-tools \) -exec rm -rf {} +
find "$DST/vendor" -type f \( -name 'phpunit*.xml*' -o -name '.php-cs-fixer*' -o -name 'phpstan*.neon*' -o -name '.scrutinizer.yml' \
    -o -name '.editorconfig' -o -name '.gitattributes' -o -name '.gitignore' -o -name 'Makefile' \) -delete

# --- 4. Signatur der App ---------------------------------------------------------------------
if [ ! -f "$CACHE/vendor/autoload.php" ]; then
    say "phpseclib 2 (zum Signieren, einmalig) …"
    mkdir -p "$CACHE"
    (cd "$CACHE" && composer require --quiet --no-interaction phpseclib/phpseclib:^2.0)
fi
php "$ROOT/tools/sign_app.php" "$DST" "$CERTS/$APP.key" "$CERTS/$APP.crt" "$CACHE/vendor/autoload.php"
php "$ROOT/tools/sign_app.php" --verify "$DST" "$CACHE/vendor/autoload.php"

# --- 5. Archiv und Store-Signatur ----------------------------------------------------------
TAR="$OUTDIR/$APP-$V3.tar.gz"
COPYFILE_DISABLE=1 tar -czf "$TAR" -C "$BUILD" "$APP"
SIG="$(openssl dgst -sha512 -sign "$CERTS/$APP.key" "$TAR" | openssl base64 -A)"
printf '%s\n' "$SIG" >"$TAR.sig.txt"
say ""
say "Fertig: $TAR"
say "Signatur fürs Hochladen: $TAR.sig.txt"
say ""
say "Nächste Schritte:"
say "  1. $APP-$V3.tar.gz öffentlich per https erreichbar ablegen (z. B. auf jofabry.de)"
say "  2. https://apps.nextcloud.com/developer/apps/releases/new – Download-Adresse und Signatur eintragen"
