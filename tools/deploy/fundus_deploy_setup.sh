#!/bin/bash
#
# fundus_deploy_setup.sh – sets up the deploy service on the Nextcloud server (remote build,
# 1.1.1.108). Run once as root:
#
#     sudo bash fundus_deploy_setup.sh --repo=git@github.com:USER/fundus-deploy.git
#
# It
#   - makes a deploy key (/etc/fundus-deploy/deploy_key) and shows its public half: add it to the
#     GitHub repository under Settings → Deploy keys, WITHOUT write access
#   - writes /etc/fundus-deploy/config with two random ntfy topics: the one to subscribe to in
#     the ntfy app on the iPhone, and one for the "Update & Install" button (not to subscribe to)
#   - installs the service (systemd: fundus-deploy) and starts it
#
# Options:
#   --repo=URL         the deploy repository (SSH form, git@github.com:…)
#   --ntfy=URL         ntfy server (default https://ntfy.sh)
#   --notify=URL       the same messages in parallel to notify, Jo's own service with ntfy's JSON
#                      (default https://notify.example.com; --notify= switches it off)
#   --topic=NAME       topic for the messages (default: kept, or a new random one)
#   --install-args=…   options for the installer (e.g. "--no-ocr")
#   --uninstall        stop and remove the service (keeps /etc/fundus-deploy)
#
set -euo pipefail
die() { echo "ERROR: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || exec sudo bash "$0" "$@"

HERE="$(cd "$(dirname "$0")" && pwd)"
ETC=/etc/fundus-deploy
LIB=/usr/local/lib/fundus-deploy
UNIT=/etc/systemd/system/fundus-deploy.service
REPO=""; NTFY=""; NOTIFY=""; NOTIFY_SET=0; TOPIC=""; IARGS=""; UNINSTALL=0
for a in "$@"; do
    case "$a" in
        --repo=*) REPO="${a#*=}" ;;
        --ntfy=*) NTFY="${a#*=}" ;;
        --notify=*) NOTIFY="${a#*=}"; NOTIFY_SET=1 ;;
        --topic=*) TOPIC="${a#*=}" ;;
        --install-args=*) IARGS="${a#*=}" ;;
        --uninstall) UNINSTALL=1 ;;
        -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
        *) die "unknown option: $a" ;;
    esac
done

if [ "$UNINSTALL" = 1 ]; then
    systemctl disable --now fundus-deploy 2>/dev/null || true
    rm -f "$UNIT"; systemctl daemon-reload
    rm -rf "$LIB" /var/lib/fundus-deploy
    echo "Deploy service removed (key and settings stay in $ETC)."
    exit 0
fi

command -v git >/dev/null || die "git missing – apt install git"
command -v python3 >/dev/null || die "python3 missing – apt install python3"
command -v ssh >/dev/null || die "ssh missing – apt install openssh-client"

mkdir -p "$ETC" && chmod 700 "$ETC"
# earlier settings stay unless given anew
old() { sed -n "s/^$1=//p" "$ETC/config" 2>/dev/null | head -1 || true; }
REPO="${REPO:-$(old REPO)}"
[ -n "$REPO" ] || die "--repo=git@github.com:USER/fundus-deploy.git missing"
NTFY="${NTFY:-$(old NTFY_URL)}"; NTFY="${NTFY:-https://ntfy.sh}"
# notify: given anew, or kept as it was (also kept switched off), or the default
if [ "$NOTIFY_SET" = 0 ]; then
    if grep -q '^NOTIFY_URL=' "$ETC/config" 2>/dev/null; then NOTIFY="$(old NOTIFY_URL)"; else NOTIFY=""; fi
fi
TOPIC="${TOPIC:-$(old TOPIC)}"; TOPIC="${TOPIC:-fundus-deploy-$(head -c 9 /dev/urandom | od -An -tx1 | tr -d ' \n')}"
CONFIRM="$(old CONFIRM)"; CONFIRM="${CONFIRM:-fundus-ok-$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')}"
IARGS="${IARGS:-$(old INSTALL_ARGS)}"

[ -s "$ETC/deploy_key" ] || ssh-keygen -q -t ed25519 -N '' -C "fundus-deploy@$(hostname)" -f "$ETC/deploy_key"
chmod 600 "$ETC/deploy_key"
cat > "$ETC/config" <<EOF
# Fundus deploy service – see fundus_deploy_setup.sh
REPO=$REPO
BRANCH=deploy
NTFY_URL=$NTFY
NOTIFY_URL=$NOTIFY
TOPIC=$TOPIC
CONFIRM=$CONFIRM
KEY=$ETC/deploy_key
FETCH_EVERY=60
POLL_EVERY=15
INSTALL_ARGS=$IARGS
EOF
chmod 600 "$ETC/config"

mkdir -p "$LIB"
install -m 755 "$HERE/fundus_deploy.py" "$LIB/fundus_deploy.py"
cat > "$UNIT" <<EOF
[Unit]
Description=Fundus deploy service (installs new versions after confirmation via ntfy)
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/bin/python3 $LIB/fundus_deploy.py
Restart=always
RestartSec=30
# runs the Fundus installer, which needs root
User=root

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable fundus-deploy >/dev/null 2>&1
systemctl restart fundus-deploy

echo
echo "Deploy service running (systemctl status fundus-deploy)."
echo
echo "1) Add this key to the GitHub repository – Settings → Deploy keys → Add deploy key,"
echo "   do NOT tick \"Allow write access\":"
echo
cat "$ETC/deploy_key.pub"
echo
echo "2) Subscribe to this topic on the iPhone (server: $NTFY) – best in the ntfy web app: ntfy.sh/app in Safari,"
echo "   Share -> Add to Home Screen; allow notifications; do NOT reserve the topic:"
echo
echo "   $TOPIC"
echo
echo "   (The second topic – $CONFIRM – is only for the \"Update & Install\" button; do not subscribe to it.)"
if [ -n "$NOTIFY" ]; then echo "   The same messages also go to notify ($NOTIFY) – subscribe to the same topic there."; fi
