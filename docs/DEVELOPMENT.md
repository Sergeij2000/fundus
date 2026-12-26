# Fundus for developers

Fundus is a Nextcloud app (plain PHP, no extra services required). It indexes every user's files in
the background, offers a search with filters and brings MiniMark as viewer and editor for Markdown
files.

| | Where |
|---|---|
| **Development/build** | build computer with macOS or Linux (apt-based, e.g. Debian/Ubuntu), project folder e.g. `~/Electron/Fundus` (with `tools/`) |
| **Operation** | Server (cloud.example.com), Nextcloud as snap, app in `/var/snap/nextcloud/current/nextcloud/extra-apps/fundus` |

---

## 1. One-time setup

### 1.1 Build computer (macOS or Linux)

Install the tools – this is the only step that differs between the systems:

| | macOS | Linux (apt) |
|---|---|---|
| Package manager | [Homebrew](https://brew.sh) | apt (built in) |
| Install | `brew install composer lftp` | `sudo apt install composer php-cli lftp unzip` |
| PHP | comes with composer | `php-cli` (above) |
| iPhone shortcut "Fundus+" | signed automatically (`shortcuts`, built into macOS) | not possible – the shortcut last signed on a Mac stays in use |
| Message at the end | notification on the screen and push via notify | push via notify only |

Everything else is the same on both systems:
```sh
mkdir -p ~/Electron/Fundus && cd ~/Electron/Fundus
unzip -j ~/Downloads/fundus_v1_0_0_2.zip 'fundus/tools/update_fundus.sh' -d tools
SFTP_PASS='xxxxx' ./tools/update_fundus.sh --init ~/Downloads/fundus_v1_0_0_2.zip
```
- **composer** fetches the approved PHP libraries: `fivefilters/readability.php` and `league/html-to-markdown`
  (saving web pages as Markdown), `smalot/pdfparser` (text from PDFs) and
  `wamania/php-stemmer` (German and English word forms: "invoices" finds "invoice", „Rechnungen“ finds „Rechnung“).
  Without composer Fundus still runs – PDFs are then found by name only, with simple word forms.
- **lftp** uploads the app to the server.
- `--init` sets up the empty folder `~/Electron/Fundus` as a project (first time only). Any other folder works the same way.

### 1.2 Server
- PHP extensions `zip` and `exif` (present in the snap, `exif` checked on 24.11.2026)
- Nextcloud cron active (comes with the snap)
- Nothing to prepare: the installer is a single file that carries the whole app.

---

## 2. New version (build computer)

```sh
cd ~/Electron/Fundus
SFTP_PASS='xxxxx' ./tools/update_fundus.sh ~/Downloads/fundus_v1_0_0_2.zip
```

The script
1. checks the package (version in `info.xml`, `js/app.js`, script and ZIP name the same; before
   going back to an older version it asks),
2. updates the project – copies only what differs; files no longer in the package are reported as
   "ORPHANED" (not deleted, not uploaded),
3. fetches the PHP libraries (`composer install` → `vendor/`),
4. on macOS signs the iPhone shortcut if it changed (section 4b),
5. packs everything (app, PHP libraries, iPhone shortcut) into **one** file
   `fundus_installer_vX_Y_Z_B.sh` and puts it next to the ZIP (older installers there are deleted),
6. uploads it to `~/Downloads` on the server (first under a temporary name, then renamed; older
   installers and the former upload folder `~/Downloads/fundus` are deleted) and compares the size as a check,
7. reports at the end with a push to the iPhone (notify, an ntfy-compatible push service), on macOS also with a notification on the screen.

If the package carries a newer version of the script, it restarts itself with it.

| Option | Effect |
| --- | --- |
| `SFTP_PASS=…` | password (without: hidden prompt; Enter = SSH key) |
| `SFTP_USER=…` | other user (default `BENUTZER`) |
| `SFTP_URL=…` | other target `host[:port]/path` (default `server.example.com:22/home/BENUTZER/Downloads`) |
| `--no-composer` | do not fetch PHP libraries |
| `--no-upload` | update the project and build the installer, upload nothing |
| `--upload-only` | build the installer from the project and upload it (e.g. after an aborted transfer) |
| `--init` | set up an empty folder as a project |
| `--no-notify` | no message at the end |
| `-h`, `--help` | help |

## 2a. Checks before a store version

Before every store version (X.Y.Z.0) the publish script runs `tests/run_checks.sh` and builds **no**
store version when a check fails. The checks cover what only shows after a while or after a setting
changed – mail index over time (new mails first, period shortened and widened again, dropped connection,
deleted mails), the server running short of storage, the OCR service (stopped runs leave nothing, its
self-test), and the main flows in a real browser (`tests/ui/` – collect signed in and out on iPhone and
iPad, the Fundus+ address, search, example filters, back to the top, help, storage warning).

```sh
bash tests/run_checks.sh
```

They need PHP 8.1+, composer and python3; the PHP packages for the checks are installed once into
`~/.cache/fundus-tests` (never into the app). New areas get their checks in `tests/server/` (one file
per area, `bootstrap.php` gives database and settings, `FakeImap.php` a mail server in memory).

---

## 3. Install (server)

```sh
ssh mein-server
bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh
```
Without root the installer asks for `sudo` itself. It first checks a checksum: if the file was
transferred incompletely, it stops before changing anything.

**Another server:** just copy this one file there and run it the same way. The installer finds
Nextcloud by itself – as a snap or as a regular installation (e.g. `/var/www/nextcloud`; `occ` then runs
as the owner of the Nextcloud files, the app goes into the writable app folder, usually `custom_apps`).
If it finds none or several: `--nextcloud=/path/to/nextcloud`. The iPhone shortcut in the installer fits
any server: when it is added on the iPhone it asks once for the Nextcloud address (prefilled with
`https://nextcloud.com` – replace it with your own address). An older shortcut with the built-in address
cloud.example.com is not offered on other servers.

| Option | Effect |
| --- | --- |
| `--nextcloud=PATH` | Nextcloud folder (with `occ`), if it is not found by itself |
| `--docker=NAME` | Nextcloud in this Docker container (found by itself for All-in-One and a single Nextcloud container) |
| `--index-now` | index everything right after installing instead of waiting for cron |
| `--ocr` | text recognition: install ocrmypdf, German and qpdf (apt) if missing, set up the OCR service |
| `--no-ocr` | leave the OCR service alone |
| `-h`, `--help` | short help |

The script disables the old app, replaces the folder, enables the app again, catches up on files
that changed during the seconds without Fundus (written, deleted, moved) and shows `fundus:status`.
The installer file stays (the next upload replaces it). The same script is in every app folder as
`tools/install_fundus.sh` and then installs that folder.

It also checks the **MySQL memory for tables** and raises it once and permanently if needed
(2 GB from 8 GB RAM, 1 GB from 4 GB) – background, measurements and undo: README.md,
"MySQL memory".

### Update or first installation – the script tells by itself

**Fundus is already installed (update):**
1. A running indexing (`fundus:index`) is stopped, the app briefly disabled.
2. The new files are copied and the app enabled again – Nextcloud adapts the database
   (new tables or columns; large changes can take a few minutes).
3. PHP is restarted so that the browser gets the new version at once.
4. Files changed in the meantime are caught up on; then a short indexing run.

**Fundus was not installed yet (first installation):**
1. Copy and enable the app – Nextcloud creates the tables `oc_fundus_*`.
2. The short indexing run (at most 1 minute) notices that nothing was ever indexed and puts
   **all files of all users** into the queue.
3. Nextcloud cron indexes the rest in the background (every 5–10 minutes one run of at most
   4 minutes). At once and completely: install with `--index-now` or run `occ fundus:index` afterwards.

Requirements: Nextcloud as snap, regular installation or Docker (otherwise `--nextcloud=PATH` or
`--docker=NAME`), root or sudo, and **Nextcloud cron** must run (Administration settings → Basic
settings → Background jobs: "Cron"; All-in-One runs it by itself).

### Nextcloud All-in-One (AIO) and other Docker installations (1.1.2.74)

Run the same installer on the server that runs Docker – nothing to do inside the container:

```sh
bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh --ocr
```

- **Found by itself** when neither a snap nor a regular installation is on the server: All-in-One's
  container `nextcloud-aio-nextcloud`, else the one running container with `/var/www/html/occ`. Several
  Nextcloud containers: `--docker=NAME`.
- The app goes into the container's writable app folder (`/var/www/html/custom_apps` – kept by AIO
  updates), owned by the web server's user; `occ` runs as `docker exec --user www-data … php occ`.
  PHP in the container is reloaded (php-fpm or Apache). If the page still shows the old version:
  restart the Nextcloud container (AIO interface: "Stop containers", "Start containers").
- **Text recognition** (`--ocr`): ocrmypdf and the OCR service are installed on the **server**, not in
  the container (an AIO update would remove them there). The service listens on the gateway address of
  the container's Docker network (e.g. `172.19.0.1:8783`) and Nextcloud is told that address. A firewall
  on the server (ufw) must let the container reach that port, e.g.
  `sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp`. Then switch it on under Administration
  settings → Fundus → Text recognition.
- **Deploy service** (remote build, 3b): set it up from an unpacked copy of the app on the server, the
  same way; it finds the version in the container and lets the installer take the Docker way:
  `tail -n +$(awk '/^__FUNDUS_PAYLOAD__$/{print NR+1; exit}' fundus_installer_vX_Y_Z_B.sh) fundus_installer_vX_Y_Z_B.sh | tar xzf -`
  then `sudo bash fundus/tools/deploy/fundus_deploy_setup.sh --repo=…` (for a container that is not AIO's:
  `--install-args="--docker=NAME"`).
- The MySQL memory check (above) is for the snap only; AIO has its own database settings.

---

## 3a. Text recognition (OCR) for scanned PDFs – optional

Only on your own server (hosted Nextclouds cannot install programs). Where it is not set up, the Fundus admin
page says so and shows the command for this server ready to copy – snap, regular installation or Docker. It
installs the programs and runs `tools/ocr/fundus_ocr_setup.sh`, which lies in the app, also in the App Store
version. The same command updates an older service or adds ffmpeg for pictures of videos.

With the installer nothing more is needed:

- If ocrmypdf is on the server, every installation sets up or updates the small service `fundus-ocr`
  (systemd, only 127.0.0.1:8783, with a key, uses all CPU cores), installs the German language if
  needed and enters address and key in Nextcloud. The waiting PDFs lie in `/var/lib/fundus-ocr` on the disk, not in `/tmp`
  (which can be a small RAM disk shared with the database); the programs' temporary files stay in the
  service's private `/tmp` (Ghostscript may only write there) and are removed after every PDF, also
  after a run was stopped.
- At every start the service sends one small test PDF the whole way (Ghostscript, tesseract, ocrmypdf) in
  its own surroundings. Fails it, the admin page shows the reason in red and Fundus sends it no PDFs
  until it is repaired and restarted (`sudo systemctl restart fundus-ocr`); `journalctl -u fundus-ocr`
  shows the same.
- For the first setup (installs ocrmypdf, German and qpdf via apt): `bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh --ocr`
- Leave it alone: `--no-ocr`.

Then: Administration settings → Fundus → "Text recognition": choose the languages and switch it on. Each user
decides in the personal settings (Personal settings → Fundus) whether their files are recognized,
which folders are included and which are skipped (e.g. `/Music`). More languages:
`sudo apt install tesseract-ocr-fra tesseract-ocr-spa` etc. (English is always included).

Recommended: **qpdf** (`sudo apt install qpdf`; `--ocr` installs it). Some PDFs cannot be drawn by
Ghostscript, which ocrmypdf uses – the admin page then shows "Ghostscript rasterizing failed". The
OCR service then tries other ways by itself: another drawing program (where the ocrmypdf version has
one), going on over single bad pages, and a copy of the PDF repaired with qpdf. Without qpdf the last
way is left out. After installing qpdf: "Try the failed ones again" on the admin page.

Safety net: if a single file fails (ocrmypdf fails, the result is unreadable, has a different page
count or is almost empty), only that file is marked as failed and stays unchanged; the result is kept
next to it as `<name>.ocrmypdf_error.pdf` for checking. The admin page lists failed files with date
and a link. OCR only stops altogether when Nextcloud's version history is missing or saving fails;
the admin page then names file and reason (also in the Nextcloud log). Switching it on again resumes.
Empty the queue: button "Empty the queue" on the admin page (click twice).
By hand (without installer): `sudo bash …/extra-apps/fundus/tools/ocr/fundus_ocr_setup.sh`;
remove with `--uninstall`. Nextcloud in Docker: `--bind 172.17.0.1 --occ "docker exec -u www-data nextcloud php occ"`.

## 3b. Delivery without a build computer (remote build) and App Store – optional

Two repositories on GitHub:

| Repository | visible | content | read by |
|---|---|---|---|
| `fundus` | **public** | source (AGPL), README, docs/ (installation and help in English and German, this page as DEVELOPMENT.md), CHANGELOG, LICENSE, SECURITY, bug and feature forms; one commit per version | everyone, App Store |
| `fundus-deploy` | **private** | branch `deploy`: installer and `manifest.json` of the newest version | only your server |

Claude builds both in its environment (`tools/publish_fundus.sh`). Details of your own server
(address, user, internal network, push topic) are replaced in the public repository; if one is
left over, the build stops.

### One-time: your own server

1. Create the **private**, empty repository `fundus-deploy` on GitHub.
2. Connect GitHub on claude.ai and give Claude access to `fundus` and `fundus-deploy`.
3. On the server (after updating to 1.1.1.112 or later):

        sudo bash /var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/deploy/fundus_deploy_setup.sh --repo=git@github.com:Sergeij2000/fundus-deploy.git

   (regular installation: `…/apps/fundus/tools/deploy/…`). The script shows
   - the **public key** → add it on GitHub in `fundus-deploy` under Settings → Deploy keys,
     do **not** tick "Allow write access";
   - the **topic** → subscribe to it in the notify app on the iPhone.

   Messages go through **notify** (your own ntfy-compatible push service; option `--notify=URL`,
   since 1.2.4.42 the only one – ntfy.sh is no longer used). Open the notify app in Safari, add it
   with Share → Add to Home Screen, start it from there, subscribe to the topic and allow
   notifications. Messages that could not be sent are kept and sent again every 5 minutes.

Then: Claude says "ready", within about a minute the iPhone gets "Fundus vX ready" with "Update <old> -> <new>", the changes and the button
**Update & Install**. One tap – the server installs within about 15 seconds and reports the result.
Log: `journalctl -u fundus-deploy`, the last installation in `/var/lib/fundus-deploy/last_install.log`.
Remove: `… fundus_deploy_setup.sh --uninstall`.

**Without the button** (deploy service 10, from Fundus 1.2.3.10): on the server

    sudo fundus-update

does the same as the button – fetches the repository, checks the installer and installs; the
progress shows in the terminal, the iPhone gets the usual messages (later, if notify is away).
`sudo fundus-update --check` only says which version is waiting. A tap on the button afterwards
only answers "already installed". The command is put in `/usr/local/sbin` by the deploy service when
it starts; the service takes up a newer version of itself when it starts, too. If the command is not
there yet (the deploy service is older than 10): once `sudo systemctl restart fundus-deploy` after a
Fundus update installed by hand – or, for the very first time, copy the service from the app:
`sudo install -m 755 /var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/deploy/fundus_deploy.py /usr/local/lib/fundus-deploy/fundus_deploy.py && sudo systemctl restart fundus-deploy`
(other installations: the app's folder instead of `/var/snap/…/extra-apps/fundus`).
Check of the command (as root, nothing on the server is touched): `sudo python3 tests/deploy_now.py`.

Only the iPhone shortcut "Fundus+" still needs a Mac (only macOS can sign it). A package
without a shortcut keeps the installed one. When a version changes the shortcut:

1. The build notices it (it compares a fingerprint of the shortcut with the previous version) and
   the message adds: "The iPhone shortcut has changed – run update_fundus.sh once on a Mac so
   that it is signed again."
2. Install as usual with "Update & Install" – the server keeps the old shortcut meanwhile, it goes
   on working.
3. On a Mac: `SFTP_PASS='…' ./tools/update_fundus.sh ~/Downloads/fundus_vX_Y_Z_B.zip`, then on the
   server `bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh` – this installer carries the newly
   signed shortcut.
4. On the iPhone load the shortcut again (the Fundus app says that yours is outdated).

### Who may change the public repository

Only you as the owner, Claude (through the Claude GitHub app) and people you invite as
collaborators can change `fundus`; everyone else can only read it. Others can still, without
touching your code: make their own copy (fork), suggest changes (pull request – taken over only
when you click "Merge") and report bugs (issues).

- Check: `fundus` → Settings → **Collaborators** – nobody should be listed.
- No bug reports wanted: Settings → General → Features → untick **Issues**.

### Releases on GitHub (one-time: the workflow file)

Every version gets its own release on github.com (`fundus` → Releases) – for everyone who
installs Fundus without the App Store:

- the installer as download (`fundus_installer_vX_Y_Z_B.sh`, one file with the app, its PHP
  libraries and the signed iPhone shortcut; built from the public, cleaned-up source with
  `tools/build_installer.sh`) and GitHub's source archive,
- the changes of this version from CHANGELOG.md,
- **X.Y.Z.0** is marked "Latest", every other version "Pre-release".

The action "Release" (`.github/workflows/release.yml`) does this by itself as soon as Claude puts
a new version on `main`; it also sets the version tag `vX.Y.Z.B` (Claude's access may not). For
X.Y.Z.0 it then hands the version to the App Store (below).

The iPhone shortcut comes from `shortcut/` of the public repository (put there from a Mac). When
the shortcut changes, sign it on a Mac (`update_fundus.sh`) and give the new
`shortcut/fundus.shortcut` of your project folder to Claude; until then the releases carry the
older one (the Fundus app then says it is outdated).

#### Adding a workflow file on github.com

Claude's GitHub access may not write workflow files (`.github/workflows/…`), and the build leaves
them alone. Each one is added once by hand:

1. Open the repository `fundus` on github.com → **Add file** → **Create new file**.
2. Name: `.github/workflows/release.yml` (typing the `/` creates the folders).
3. Content: the file below (also in the project as `tools/repo/github/workflows/release.yml`).
4. **Commit changes…** → "Commit directly to the main branch" → **Commit changes**.
5. Check under **Actions**: "Release" is listed. It runs at the next version; at once:
   Actions → Release → **Run workflow**. When the file changes in a later version, Claude says so –
   then replace the content the same way (open the file → pencil → paste → commit).

The workflow file (`.github/workflows/release.yml`):

<!-- release.yml: the same as tools/repo/github/workflows/release.yml (the build checks it) -->
```yaml
# Fundus → GitHub releases and the Nextcloud App Store (1.1.1.122, verified releases 1.1.1.140)
#
# Runs on every new version on main (Claude puts each one there). The version comes from
# appinfo/info.xml; a version that already has a release is skipped.
#
#  1. "release": builds the installer (ONE file, tools/build_installer.sh – the app, its PHP
#     libraries and the signed iPhone shortcut from shortcut/) and makes the release vX.Y.Z.B with
#     the changes of this version from CHANGELOG.md. X.Y.Z.0 becomes "Latest", every other version
#     a "Pre-release". The tag is made by this action (Claude's access may not push tags).
#     Verified (1.1.1.140): the tag does not point at Claude's upload (unsigned) but at a commit
#     this action makes through GitHub's API with the very same content – GitHub signs such
#     commits itself, so the release shows "Verified", with the repository owner as author.
#  2. "appstore", only for X.Y.Z.0: waits for the approval in the environment "appstore" (a required
#     reviewer – the request comes to the GitHub app on the iPhone), builds and signs
#     fundus-X.Y.Z.tar.gz (tools/make_release.sh), attaches it to the same release and hands it
#     to apps.nextcloud.com. (In one workflow: a tag made by an action starts no other workflow.)
#
# Secrets of the environment "appstore" (only needed for step 2):
#   APP_PRIVATE_KEY  contents of fundus.key (the app certificate's private key)
#   APP_PUBLIC_CRT   contents of fundus.crt (issued by Nextcloud)
#   APPSTORE_TOKEN   API token from apps.nextcloud.com (account → API token)
#
# By hand: Actions → "Release" → Run workflow (makes the release of the version on main if missing).

name: Release

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: release
  cancel-in-progress: false

jobs:
  release:
    runs-on: ubuntu-latest
    outputs:
      tag: ${{ steps.v.outputs.tag }}
      store: ${{ steps.v.outputs.store }}
      made: ${{ steps.v.outputs.made }}
    steps:
      - uses: actions/checkout@v6

      - name: Version
        id: v
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          set -euo pipefail
          V4="$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' appinfo/info.xml | head -1)"
          [[ "$V4" =~ ^([0-9]+\.[0-9]+\.[0-9]+)\.([0-9]+)$ ]] || { echo "no four-part version: $V4"; exit 1; }
          V3="${BASH_REMATCH[1]}"; B="${BASH_REMATCH[2]}"
          echo "V4=$V4" >> "$GITHUB_ENV"; echo "V3=$V3" >> "$GITHUB_ENV"; echo "B=$B" >> "$GITHUB_ENV"
          echo "tag=v$V4" >> "$GITHUB_OUTPUT"
          echo "store=$([ "$B" = 0 ] && echo true || echo false)" >> "$GITHUB_OUTPUT"
          if gh release view "v$V4" >/dev/null 2>&1; then
            echo "release v$V4 exists – nothing to do"
            echo "made=false" >> "$GITHUB_OUTPUT"
          else
            echo "made=true" >> "$GITHUB_OUTPUT"
          fi

      - uses: shivammathur/setup-php@v2
        if: steps.v.outputs.made == 'true'
        with:
          php-version: '8.3'
          tools: composer

      - name: Build the installer
        if: steps.v.outputs.made == 'true'
        run: |
          set -euo pipefail
          export FD_VENDOR_CACHE="$RUNNER_TEMP/vendor"
          bash tools/build_installer.sh . "$RUNNER_TEMP/dist" --shortcut shortcut | tee "$RUNNER_TEMP/build.txt"
          echo "INSTALLER=$(sed -n 's/^INSTALLER=//p' "$RUNNER_TEMP/build.txt")" >> "$GITHUB_ENV"

      - name: Verified commit
        if: steps.v.outputs.made == 'true'
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          set -euo pipefail
          # the same content as the upload, its child, made by GitHub (signed) – author: the owner
          TREE="$(gh api "repos/$GITHUB_REPOSITORY/git/commits/$GITHUB_SHA" --jq .tree.sha)"
          OWNER="${GITHUB_REPOSITORY_OWNER}"
          OID="$(gh api "users/$OWNER" --jq .id)"
          make() {
            gh api -X POST "repos/$GITHUB_REPOSITORY/git/commits" -f message="Fundus $V4" -f tree="$TREE" \
              -f "parents[]=$GITHUB_SHA" "$@" --jq .sha
          }
          REL="$(make -f "author[name]=$OWNER" -f "author[email]=$OID+$OWNER@users.noreply.github.com")"
          OK="$(gh api "repos/$GITHUB_REPOSITORY/commits/$REL" --jq .commit.verification.verified)"
          if [ "$OK" != "true" ]; then
            echo "not verified with the owner as author – made by the action alone"
            REL="$(make)"
            OK="$(gh api "repos/$GITHUB_REPOSITORY/commits/$REL" --jq .commit.verification.verified)"
          fi
          echo "release commit $REL (verified: $OK)"
          echo "REL=$REL" >> "$GITHUB_ENV"

      - name: Release
        if: steps.v.outputs.made == 'true'
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          set -euo pipefail
          awk -v v="## $V4 " 'index($0, v) == 1 { on = 1; next } on && /^## / { exit } on' CHANGELOG.md > "$RUNNER_TEMP/notes.md"
          [ -s "$RUNNER_TEMP/notes.md" ] || echo "Fundus $V3 ($B)" > "$RUNNER_TEMP/notes.md"
          {
            echo
            echo "---"
            echo "**Install:** copy \`$(basename "$INSTALLER")\` to the server and run \`bash $(basename "$INSTALLER")\` (asks for sudo). Details: [docs/INSTALL.md](https://github.com/${GITHUB_REPOSITORY}/blob/main/docs/INSTALL.md)."
          } >> "$RUNNER_TEMP/notes.md"
          if [ "$B" = 0 ]; then KIND=(--latest); else KIND=(--prerelease --latest=false); fi
          gh release create "v$V4" "$INSTALLER" --target "${REL:-$GITHUB_SHA}" --title "Fundus $V3 ($B)" \
            --notes-file "$RUNNER_TEMP/notes.md" "${KIND[@]}"

  appstore:
    needs: release
    if: needs.release.outputs.store == 'true' && needs.release.outputs.made == 'true'
    runs-on: ubuntu-latest
    environment: appstore
    env:
      TAG: ${{ needs.release.outputs.tag }}
    steps:
      - uses: actions/checkout@v6

      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.3'
          tools: composer

      - name: Build and sign
        env:
          APP_PRIVATE_KEY: ${{ secrets.APP_PRIVATE_KEY }}
          APP_PUBLIC_CRT: ${{ secrets.APP_PUBLIC_CRT }}
        run: |
          set -euo pipefail
          [ -n "$APP_PRIVATE_KEY" ] && [ -n "$APP_PUBLIC_CRT" ] || { echo "secrets APP_PRIVATE_KEY / APP_PUBLIC_CRT missing"; exit 1; }
          export FD_CERTS="$RUNNER_TEMP/certs" FD_CACHE="$RUNNER_TEMP/cache" OUTDIR="$RUNNER_TEMP/out"
          mkdir -p "$FD_CERTS" "$OUTDIR" && chmod 700 "$FD_CERTS"
          printf '%s\n' "$APP_PRIVATE_KEY" > "$FD_CERTS/fundus.key"
          printf '%s\n' "$APP_PUBLIC_CRT" > "$FD_CERTS/fundus.crt"
          chmod 600 "$FD_CERTS/fundus.key"
          bash tools/make_release.sh
          V3="${TAG#v}"; V3="${V3%.0}"
          echo "V3=$V3" >> "$GITHUB_ENV"
          echo "TAR=$OUTDIR/fundus-$V3.tar.gz" >> "$GITHUB_ENV"
          rm -f "$FD_CERTS/fundus.key"

      - name: Attach to the release
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh release upload "$TAG" "$TAR" --clobber

      - name: Nextcloud App Store
        env:
          APPSTORE_TOKEN: ${{ secrets.APPSTORE_TOKEN }}
        run: |
          set -euo pipefail
          URL="https://github.com/${GITHUB_REPOSITORY}/releases/download/${TAG}/fundus-${V3}.tar.gz"
          SIG="$(cat "$TAR.sig.txt")"
          # the store fetches the file itself: wait until the release asset answers
          for i in 1 2 3 4 5 6; do curl -sfIL "$URL" >/dev/null && break; sleep 10; done
          python3 -c 'import json,sys; print(json.dumps({"download": sys.argv[1], "signature": sys.argv[2], "nightly": False}))' "$URL" "$SIG" > "$RUNNER_TEMP/release.json"
          code="$(curl -s -o "$RUNNER_TEMP/answer.txt" -w '%{http_code}' -X POST https://apps.nextcloud.com/api/v1/apps/releases \
            -H "Authorization: Token $APPSTORE_TOKEN" -H 'Content-Type: application/json' --data @"$RUNNER_TEMP/release.json")"
          cat "$RUNNER_TEMP/answer.txt"; echo
          case "$code" in 200|201) echo "App Store: Fundus $V3 accepted ($code)";; *) echo "App Store answered $code"; exit 1;; esac
```

### One-time: App Store

1. App certificate: `./tools/make_release.sh --csr` on the build computer (macOS or Linux), submit `fundus.csr` by pull request at
   github.com/nextcloud/app-certificate-requests, save the certificate you get back as `fundus.crt`;
   register the app on apps.nextcloud.com.
2. The workflow file `.github/workflows/release.yml` (above) – the App Store step is part of it.
3. In the repository `fundus` create the environment **appstore** under Settings → Environments, add
   yourself as **Required reviewer** and set three secrets: `APP_PRIVATE_KEY` (content of
   `fundus.key`), `APP_PUBLIC_CRT` (content of `fundus.crt`), `APPSTORE_TOKEN` (apps.nextcloud.com →
   account → API token).

Then: after the release of each version **X.Y.Z.0** the action waits for your approval (in the
GitHub app on the iPhone), builds and signs `fundus-X.Y.Z.tar.gz`, attaches it to the release and
registers it with the App Store. Before step 3 is done, that part of the action fails – the
release itself is there anyway.

## 3c. E-mail accounts (IMAP) – optional

Administration settings → Fundus → **Allow e-mail accounts (IMAP)** (off by default). Then each
user adds mailboxes in the personal settings → Fundus → "E-mail accounts" (server, user, password,
"Test connection", folders). Fundus keeps only an index (sender, recipients, subject, text – no
attachments) in its tables; a mail is fetched from the mail server when it is opened. Nothing on
the mail server changes (read-only, not even the "seen" flag). Passwords are stored encrypted with
Nextcloud's secret. Microsoft accounts (OAuth only) do not work.

- Background job every 5 minutes (at most 3 minutes each); a large mailbox comes in over several
  runs, newest mails first. Mails deleted on the server leave the index on the next run.
- At once: `nextcloud.occ fundus:mail jo --minutes=10`; status of all accounts: `nextcloud.occ fundus:mail`.
- Index entries of mails have file ids from 10^15 on (table `oc_fundus_mail` maps them to folder
  and UID); they are left out of the file counts and the file checks.

## 4. Check

```sh
sudo nextcloud.occ fundus:status
```

Expected:
- `PDF text: yes` and `German word forms: yes (Snowball)` – otherwise `vendor/` is missing (composer)
- `Photo data (EXIF): yes`, `Office files (zip): yes`
- `Waiting in queue` goes towards 0 over time

More commands:

| Command | Effect |
| --- | --- |
| `nextcloud.occ fundus:index` | work through the queue now in one go; waits for a running cron pass (`-w 10` minutes). Every 100 files a line with pace and slowest file; `-v` every file with its duration, `-m 10` at most 10 minutes |
| `sudo nohup nextcloud.occ fundus:index > /tmp/fundus-index.log 2>&1 &` | the same in the background (terminal may close); progress: `tail /tmp/fundus-index.log` |
| `nextcloud.occ fundus:status --failed` | files whose content could not be read, with the reason (with `jo` only those of jo) |
| `nextcloud.occ fundus:status --failed --retry` | have them read once more (next background run or `fundus:index`) |
| `nextcloud.occ fundus:scan jo` | queue all files of jo again |
| `nextcloud.occ fundus:scan --all` | all users |
| `nextcloud.occ fundus:scan --check` | check the index against the file list (catch up on deleted and moved files) |
| `nextcloud.occ fundus:scan --all --since=<Unix time>` | queue only files written since then |
| `nextcloud.occ fundus:status --space` | where the index space and the database's memory go (several minutes) |
| `nextcloud.occ fundus:optimize` | give back the space deleted entries left inside Fundus' tables (minutes; needs free disk space about the size of the largest table). After a reorganization by an update Fundus does it by itself once, at night 2–5 h |

### MiniMark in Fundus
Click a search result with an `.md` file in Fundus → MiniMark opens in its own browser tab with the
file. Edit, ⌘S → the file is changed in Nextcloud.

If MiniMark lacks its manual or spell check, the web server passes `.md`/`.dic` files on to
Nextcloud. `fundus/minimark/.htaccess` prevents that; it only works if Apache reads `.htaccess`
files in the app folder.

---

## 4a. Fundus as an app on phone, tablet or computer

Fundus has its own app page without the Nextcloud interface: `https://cloud.example.com/apps/fundus/app`
(depending on the server setting also `…/index.php/apps/fundus/app`).

- **iPhone/iPad:** open the address in Safari → Share → "Add to Home Screen".
- **Android:** in Chrome menu → "Install app" (or "Add to Home screen").
- **Computer (Linux, macOS, Windows):** in Chrome or Edge the install button in the address bar
  ("Install"); on macOS also in Safari "File → Add to Dock". Or simply use a browser tab.
- On first start tap "Sign in with Nextcloud" (password and confirmation code); then the app stays
  logged in until Nextcloud ends the login.

## 4b. Capture (clips)

- "+" at the bottom right, in the app and on the Fundus page in Nextcloud (it shows the app).
- Each clip is its own Markdown file with a header (title, source, date, tags), in a folder of your
  choice: a name without "/" lies in `/Fundus`, "/Work/Clips" exactly there. Pictures of saved pages
  are embedded in the clip, reduced in size (no picture files next to it; up to 1.0.2.23 originals were
  in `.pictures/` – clean up: `nextcloud.occ fundus:tidy-pictures BENUTZER [--delete]`). Kinds: note,
  link, selection, simplified page, complete page, document.
- In the list clips are twice as tall, with a small preview picture (always the first picture in the
  clip – replacing it changes the preview); the filter "Clip" shows only them.
- Multi-page articles (Golem and the like): the further pages come into the clip too – via the
  bookmark button with your login (set up the bookmark button once again since 1.0.2.23); for a typed address
  the server fetches them.
- Filter "Not read" (app and Fundus page): files whose content Fundus could not read, with the reason
  in the row (e.g. "too large to read", "encrypted", "error: …").
- Bookmark button (computer, any browser): gear → puzzle piece ("Manage “Fundus+”") → drag
  "Fundus+" into the bookmarks bar. Allow pop-ups for the page being read if the browser asks.
- Android (since 1.0.2.55): install the Fundus app in Chrome on the home screen (menu → "Install app"
  or "Add to Home screen"). Then "Fundus" is in the share menu of every app; sharing a page opens the
  capture dialog (the server loads the page – paywalled content only as far as publicly visible).
- Shortcut "Fundus+" (iPhone/iPad, since 1.0.2.34): does in Safari's share menu the same as the
  bookmark button, in the same tab; after "Done" it goes back to the article. Setup:
  1. The update script signs it on macOS and uploads it with the app (signed again only when it
     changed; it lies in the project under `shortcut/`; needs php and the `shortcuts` command, both
     present on macOS with composer installed). On Linux this step is skipped and the last signed
     shortcut stays in use. One shortcut for all servers.
  2. On the iPhone in the Fundus app: "Manage “Fundus+”" → "Load the iOS shortcut" → when asked for the
     address enter your own Nextcloud address (e.g. `https://cloud.example.com`) → "Add shortcut" (delete
     an older one first). Web pages only – photos are captured with the "+" button (the photo route via
     the shortcut, 1.0.4.48–57, was removed again in 1.0.4.58).
  3. On the iPhone: Settings → Apps → Shortcuts → Advanced → switch on "Allow Running Scripts".
  4. Use: article in Safari → Share → "Fundus+". The first time per website iOS asks whether the
     shortcut may access the page → "Always Allow".
  If the bookmark button changes, the update script signs again and says so at the end; then load the
  shortcut on the iPhone again.
- "Simplified page" and "Complete page" need the libraries `fivefilters/readability.php` and
  `league/html-to-markdown` (fetched by `update_fundus.sh` via composer). Without them both are greyed out.

## 5. Uninstall and reinstall

```sh
sudo nextcloud.occ app:remove fundus
```
(or in Nextcloud under Apps: Fundus "Disable", then "Remove")

**What stays:** Nextcloud does not delete an app's database tables when removing it, and Fundus has
no cleanup step of its own. So the tables `oc_fundus_*` stay – index, queue, exclusions and pins.
Nextcloud also remembers that they were already created. The users' folder `/Fundus` (clips, notes)
is untouched anyway.

**What may be lost:** Fundus' app settings. `occ app:remove` without `--keep-data` deletes them;
removing in the Apps management may or may not. This includes the note "fully indexed once" and
whatever was set in the Fundus administration (then back to defaults).
Keep them: `sudo nextcloud.occ app:remove fundus --keep-data`.

**Reinstall:** simply run the installer again (section 3). Fundus keeps using the existing tables;
pins and exclusions are back. If the note "fully indexed once" is missing, Fundus puts all files into
the queue once and checks them – that takes a while but destroys nothing.

**From scratch** (without old data, since 1.3.4.0): `bash fundus_installer_vX_Y_Z_B.sh --remove-all` removes the app, its
tables and every other entry in Nextcloud's database, its stored data and the OCR service; the users' files stay. The
database part is the small app `tools/remover`, called through occ (MySQL/MariaDB, PostgreSQL, SQLite; snap, Docker,
regular). Test with real, fresh Nextclouds: `NC_CODE=/path/to/nextcloud bash tests/remove_all.sh INSTALLER.sh`.

**Gentle test of the installation route:** disable and remove the app in Nextcloud, then run the
installer. The files are copied as for a first installation, the existing tables are reused.

---

## Server settings in detail


### MySQL memory (innodb_buffer_pool_size)

**What:** the memory MySQL uses for tables. In the Nextcloud snap it is 128 MB out of the box –
too small for Nextcloud's file list and Fundus' index (together several hundred MB). MySQL then
has to go to disk on almost every change, and indexing the contents crawls.

**Measured (25.11.2026, cloud.example.com, 14 GB RAM):** with 128 MB about 21 files/minute
(source files), after rebuilding the word index (1.0.0.75) about 80, plus 2 GB memory. Since
1.2.6.23 4 GB on servers with 16 GB: the word index alone has grown to well over 600 MB.

**Automatically:** `tools/install_fundus.sh` checks the value on every installation (since 1.0.0.76)
and raises it when it is smaller than

| Server memory | MySQL memory |
|---|---|
| 16 GB or more | 4 GB |
| 8 GB or more | 2 GB |
| 4 GB or more | 1 GB |
| less | unchanged |

It is never lowered. The output is in step 3 ("check MySQL memory for tables").

**By hand** (the same, e.g. without installing):

```
free -g                                     # server memory ("total")
sudo nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = 4294967296"   # 4 GB (2 GB: 2147483648)
sudo nextcloud.mysql-client -e "SHOW VARIABLES LIKE 'innodb_buffer_pool_size'"      # check
```

- Takes effect at once, without restart or interruption; MySQL fills the memory bit by bit.
- `SET PERSIST` stores the value in MySQL's own data folder (`mysqld-auto.cnf`): it survives
  restarts and snap updates. The snap's settings file (`/snap/nextcloud/current/my.cnf`) is
  read-only and stays untouched.
- Undo: `sudo nextcloud.mysql-client -e "RESET PERSIST innodb_buffer_pool_size"` – from the next
  MySQL restart the default applies again (at once: additionally
  `SET GLOBAL innodb_buffer_pool_size = 134217728`).

All of Nextcloud benefits (the file list is then also kept in memory), not only Fundus.

### Internet services (Administration settings → Fundus)

Fundus works without internet. Place names for photos (OpenStreetMap Nominatim) and album covers
(MusicBrainz/Cover Art Archive, Deezer, Apple) are only looked up when an administrator allows it
and the user switches it on in the app. A new installation starts with all internet services off;
an existing one keeps everything allowed on update.

