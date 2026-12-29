#!/bin/bash
# Fundus OCR service – set up, update or remove (Fundus 1.1.1.88).
#
# Run once on the Nextcloud server as root, after "apt install ocrmypdf tesseract-ocr-deu":
#   sudo bash fundus_ocr_setup.sh                 install or update, tell Nextcloud the address and key
#   sudo bash fundus_ocr_setup.sh --uninstall     remove the service and the settings
# Options:
#   --bind ADDR   address the service listens on (default 127.0.0.1; a Nextcloud in Docker needs the
#                 address of the Docker bridge, e.g. 172.17.0.1)
#   --port N      port (default 8783)
#   --url URL     address Nextcloud uses to reach the service (default http://BIND:PORT)
#   --occ "CMD"   how to call occ (found by itself for the snap and the usual native paths; for Docker
#                 e.g. --occ "docker exec -u www-data nextcloud php occ")
#   --jobs N      CPU cores per PDF (default: all cores of the server)
set -euo pipefail

BIND=127.0.0.1
PORT=8783
URL=''
OCC=''
JOBS=''
UNINSTALL=0
while [ $# -gt 0 ]; do
	case "$1" in
		--bind) BIND="$2"; shift 2 ;;
		--port) PORT="$2"; shift 2 ;;
		--url) URL="$2"; shift 2 ;;
		--occ) OCC="$2"; shift 2 ;;
		--jobs) JOBS="$2"; shift 2 ;;
		--uninstall) UNINSTALL=1; shift ;;
		-h|--help) sed -n '2,17p' "$0"; exit 0 ;;
		*) echo "Unknown option: $1" >&2; exit 2 ;;
	esac
done
[ -n "$URL" ] || URL="http://$BIND:$PORT"

if [ "$(id -u)" != "0" ]; then
	echo "Please run with sudo: sudo bash $0" >&2
	exit 1
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LIB=/usr/local/lib/fundus-ocr
ETC=/etc/fundus-ocr
UNIT=/etc/systemd/system/fundus-ocr.service

find_occ() {
	if [ -n "$OCC" ]; then return 0; fi
	if command -v nextcloud.occ >/dev/null 2>&1; then OCC="nextcloud.occ"; return 0; fi
	for d in /var/www/nextcloud /var/www/html/nextcloud /var/www/html /srv/www/nextcloud /usr/share/nginx/nextcloud; do
		if [ -f "$d/occ" ]; then
			local owner
			owner="$(stat -c %U "$d/occ")"
			OCC="sudo -u $owner php $d/occ"
			return 0
		fi
	done
	return 1
}

if [ "$UNINSTALL" = "1" ]; then
	systemctl disable --now fundus-ocr.service 2>/dev/null || true
	rm -f "$UNIT"
	systemctl daemon-reload
	rm -rf "$LIB" "$ETC"
	if find_occ; then
		$OCC config:app:delete fundus ocr_url >/dev/null 2>&1 || true
		$OCC config:app:delete fundus ocr_key >/dev/null 2>&1 || true
		echo "Fundus OCR removed (service and Nextcloud settings)."
	else
		echo "Fundus OCR service removed. Nextcloud settings: occ config:app:delete fundus ocr_url / ocr_key"
	fi
	exit 0
fi

if ! command -v ocrmypdf >/dev/null 2>&1; then
	echo "ocrmypdf is missing: sudo apt install ocrmypdf tesseract-ocr-deu" >&2
	exit 1
fi
# ffmpeg makes the stills of videos for Fundus' lists (1.2.7.83, Jo: with the OCR installation) – a Nextcloud
# snap has none of its own; without it the videos keep their badge, OCR works all the same
# the distribution's package, never the snap (insta360viewer: the snap lacks the Intel media driver; and a systemd
# service does not see /snap/bin): /usr/bin/ffmpeg
if [ ! -x /usr/bin/ffmpeg ]; then
	if command -v apt-get >/dev/null 2>&1; then
		echo "Installing ffmpeg (pictures of videos in Fundus' lists) …"
		DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg >/dev/null \
			|| echo "! ffmpeg could not be installed – by hand: sudo apt install ffmpeg (videos keep their badge until then)" >&2
	elif ! command -v ffmpeg >/dev/null 2>&1; then
		echo "! ffmpeg is missing – install it with the server's package manager for pictures of videos" >&2
	fi
fi
FF=/usr/bin/ffmpeg
if [ ! -x "$FF" ]; then
	FF="$(command -v ffmpeg 2>/dev/null || true)"
	case "$FF" in /snap/*) FF='' ;; esac   # not the snap (see above)
fi
command -v python3 >/dev/null 2>&1 || { echo "python3 is missing" >&2; exit 1; }
command -v systemctl >/dev/null 2>&1 || { echo "systemd is needed" >&2; exit 1; }
[ -f "$HERE/fundus_ocr.py" ] || { echo "fundus_ocr.py not found next to this script" >&2; exit 1; }

install -d -m 0755 "$LIB"
install -m 0644 "$HERE/fundus_ocr.py" "$LIB/fundus_ocr.py"
# word lists for the check against nonsense text (1.2.6.53): MiniMark's spelling dictionaries, German and English
install -d -m 0755 "$LIB/words"
for w in de en; do
	[ -f "$HERE/../../minimark/dict/$w.dic" ] && install -m 0644 "$HERE/../../minimark/dict/$w.dic" "$LIB/words/$w.dic"
done
install -d -m 0700 "$ETC"
if [ ! -s "$ETC/key" ]; then
	(umask 077; head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-40 > "$ETC/key")
fi
KEY="$(cat "$ETC/key")"

# At most half of the server's memory, 2 GB at least (1.3.6.26): Nextcloud and its database need the rest. See OUT OF MEMORY in fundus_ocr.py
MEM_MB="$(awk '/^MemTotal:/ { m = int($2 / 2048); print (m < 2048 ? 2048 : m) }' /proc/meminfo 2>/dev/null || true)"

cat > "$UNIT" <<EOF
[Unit]
Description=Fundus OCR service (ocrmypdf and video stills for the Fundus Nextcloud app)
After=network.target docker.service
# a Docker bridge address appears only with Docker: tried again until it is there (1.1.2.74)
StartLimitIntervalSec=0

[Service]
Type=simple
ExecStart=/usr/bin/python3 $LIB/fundus_ocr.py
Environment=FUNDUS_OCR_BIND=$BIND
Environment=FUNDUS_OCR_PORT=$PORT
$( [ -n "$JOBS" ] && echo "Environment=FUNDUS_OCR_JOBS=$JOBS" )
Environment=HOME=/tmp
$( [ -n "$FF" ] && echo "Environment=FUNDUS_OCR_FFMPEG=$FF" )
# the waiting PDFs on the disk, not in /tmp (1.2.0.2): /tmp can be a small RAM disk shared with the
# database – it filled up on Jo's server. The programs' own temporary files stay in the private /tmp:
# Ghostscript may write only there (with TMPDIR on the disk every PDF failed, 1.2.2.3); the service
# removes them after every PDF.
StateDirectory=fundus-ocr
Environment=FUNDUS_OCR_DIR=/var/lib/fundus-ocr/jobs
LoadCredential=key:$ETC/key
DynamicUser=yes
PrivateTmp=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
Nice=10
$( [ -n "$MEM_MB" ] && echo "MemoryMax=${MEM_MB}M" )
# out of memory: the kernel ends the program at work, the service goes on with the next PDF
OOMPolicy=continue
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable fundus-ocr.service >/dev/null 2>&1
systemctl restart fundus-ocr.service

# Does it answer?
ok=0
for _ in 1 2 3 4 5 6 7 8 9 10; do
	if python3 - "$BIND" "$PORT" "$KEY" <<'PY' >/tmp/fundus-ocr-info.$$ 2>/dev/null
import sys, urllib.request
host = sys.argv[1] if sys.argv[1] not in ('0.0.0.0', '::') else '127.0.0.1'
r = urllib.request.Request('http://%s:%s/info' % (host, sys.argv[2]), headers={'X-Fundus-Key': sys.argv[3]})
print(urllib.request.urlopen(r, timeout=5).read().decode())
PY
	then ok=1; break; fi
	sleep 1
done
if [ "$ok" != "1" ]; then
	rm -f /tmp/fundus-ocr-info.$$
	echo "The service does not answer – see: journalctl -u fundus-ocr" >&2
	exit 1
fi
echo "Service runs: $(cat /tmp/fundus-ocr-info.$$)"
rm -f /tmp/fundus-ocr-info.$$

if find_occ; then
	$OCC config:app:set fundus ocr_url --value="$URL" >/dev/null
	$OCC config:app:set fundus ocr_key --value="$KEY" >/dev/null
	echo "Nextcloud knows the service now ($URL)."
	echo "Next: Administration settings → Fundus → Text recognition (OCR): switch it on and choose the languages."
else
	echo "occ not found. Tell Nextcloud the service with:"
	echo "  occ config:app:set fundus ocr_url --value=\"$URL\""
	echo "  occ config:app:set fundus ocr_key --value=\"$KEY\""
fi
