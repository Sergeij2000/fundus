# Fundus

**Find your files instead of searching for them – on your own Nextcloud server.**

Current version: **v1.1.1.134** (07.12.2026) · [Changes](CHANGELOG.md) · License: [AGPL-3.0-or-later](LICENSE)

Fundus is a content management system (CMS) for your own [Nextcloud](https://nextcloud.com) instance or server: it
collects, indexes and organises what you keep – files, e-mails, web pages, clips and notes – and
makes all of it findable in one place. In the background it reads all files of an account – names,
contents and details such as title, artist or place – and builds a search index from them. With it you find any file in a fraction of a second, on the Nextcloud page or in
the standalone Fundus app (PWA) on iPhone, iPad, Android and the computer.
Everything stays on your server.

**All the work happens on the server.** Indexing, text recognition and every search run on your
Nextcloud server. The app on your device is only the interface to this search service: it shows the
results and loads a file's data only when you ask for it – to read, edit or play it. Nothing is
copied to your devices in advance.

**One app, every platform.** The Fundus app runs in the browser with the same interface on Linux,
macOS, Windows, iOS, Android and more – install it on the home screen or dock, or just open it in
a browser tab.

<p>
  <img src="docs/images/list.png" width="24%" alt="Search list with indexing progress">
  <img src="docs/images/filter.png" width="24%" alt="Filters by kind, folder, period and sort order">
  <img src="docs/images/viewer.png" width="24%" alt="Viewer with search inside the document">
  <img src="docs/images/player.png" width="24%" alt="Music player">
</p>

## What Fundus does

- **Search on the server** in names and contents: PDF, Office, text and Markdown, e-mails, program code
  (about 190 languages), photos (place, camera), music (title, artist, album), videos
- **Search like Google**: `-word`, `OR`, brackets, `"exact phrase"`, `AROUND(5)`, `100..500`,
  `intitle:`, `filetype:pdf`, `site:/Scans`, `after:2025` – a single `?` in the search field shows them all
- **Text recognition (OCR)** for scanned PDFs via ocrmypdf – the original stays in the version history
- **Music player** with album covers, favorites, shuffle and lock-screen controls
- **View** PDFs, images, videos, notes and code right in the app;
  edit notes in the built-in editor MiniMark
- **Capture** notes, links, web pages and photos – from the iPhone with the "Fundus+" shortcut,
  on the computer with a bookmarklet or the Chrome extension; everything ends up as a normal file in Nextcloud
- **E-mail**: connect IMAP mailboxes – Fundus indexes sender, recipients, subject and text (no
  attachments) and fetches a mail from the mail server only when you open it; read-only
- **Favorites, tags, filters** by kind, folder, time span
- **Privacy**: works without internet; place names and album covers only when the administrator
  allows it and the user switches it on
- **Languages**: English and German

## Documentation

| | |
|---|---|
| User help | [docs/HELP.md](docs/HELP.md) · German: [docs/HILFE.md](docs/HILFE.md) |
| Installation and operation | [docs/INSTALL.md](docs/INSTALL.md) |
| Server settings | [docs/SERVER.md](docs/SERVER.md) |
| Changes | [CHANGELOG.md](CHANGELOG.md) |
| Security | [SECURITY.md](SECURITY.md) |

## Requirements

- Nextcloud 28 to 35 (snap, Docker or regular installation), PHP 8.1 or newer
- for text recognition: `ocrmypdf` with Tesseract (`apt install ocrmypdf tesseract-ocr-deu`)

## Installation in short

One installer – one file – sets up Fundus on any server with Nextcloud:

```
bash fundus_installer_vX_Y_Z_B.sh
```

It finds Nextcloud by itself, checks its own checksum before changing anything, and sets up text
recognition if needed. Details: [docs/INSTALL.md](docs/INSTALL.md).

---

Author: Jo Fabry · [jofabry.de](https://jofabry.de/index.html?project=projekt-fundus) · [Report a bug](https://github.com/Sergeij2000/fundus/issues)
