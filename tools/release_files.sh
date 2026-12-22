#!/usr/bin/env bash
# Fundus – the files of the app that go into the store package (relative paths, one per line).
# One list for make_release.sh and the check tests/server/release_tree.php (1.2.3.36): what runs in
# the app must lie inside it – tools/ (helpers for the developer), tests/, MEMORY/ and the
# working notes stay out – except tools/ocr/fundus_ocr* (1.2.7.108): the admin page gives the
# command that runs it on the server. Usage: tools/release_files.sh <app folder>
set -euo pipefail
ROOT="${1:?app folder}"
cd "$ROOT" && find . -type f \
    -not -path './.git/*' -not -path './vendor/*' -not -path './MEMORY/*' \( -not -path './tools/*' -o -path './tools/ocr/fundus_ocr*' \) -not -path './tests/*' -not -path './src/*' \
    -not -name 'SESSION.md' -not -name 'KONZEPT.md' -not -name 'INSTALL.md' \
    -not -name '.DS_Store' -not -name 'composer.lock' -not -name '*.new[0-9]*' -not -path './shortcut/.source.sha' \
    | sed 's#^\./##'
