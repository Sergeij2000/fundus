# Fundus

**Dateien finden statt suchen – auf dem eigenen Nextcloud-Server.**

Aktuelle Version: **v1.1.1.111** (07.12.2026) · [Änderungen](CHANGELOG.md) · Lizenz: [AGPL-3.0-or-later](LICENSE)

Fundus ist eine App für [Nextcloud](https://nextcloud.com). Sie liest im Hintergrund alle Dateien
eines Kontos – Namen, Inhalte und Angaben wie Titel, Interpret oder Aufnahmeort – und legt daraus
einen Suchindex an. Damit findest du jede Datei in Bruchteilen einer Sekunde, in der Nextcloud-Seite
oder in der eigenständigen Fundus-App (PWA) auf iPhone, iPad, Android und am Computer.
Alles bleibt auf deinem Server.

## Was Fundus kann

- **Suchen** in Namen und Inhalten: PDF, Office, Text und Markdown, E-Mails, Programmcode
  (rund 190 Sprachen), Fotos (Ort, Kamera), Musik (Titel, Interpret, Album), Videos
- **Suche wie bei Google**: `-wort`, `ODER`, Klammern, `"genau so"`, `NAHE(5)`, `100..500`,
  `titel:`, `typ:pdf`, `ordner:/Scans`, `nach:2025` – ein einzelnes `?` im Suchfeld zeigt alle
- **Texterkennung (OCR)** für gescannte PDFs über ocrmypdf – das Original bleibt im Versionsverlauf
- **Musik-Player** mit Albumcovern, Favoriten, Zufall und Sperrbildschirm-Steuerung
- **Ansehen** von PDFs, Bildern, Videos, Notizen und Code direkt in der App;
  Notizen bearbeiten im eingebauten Editor MiniMark
- **Erfassen**: Notizen, Links, Webseiten und Fotos – vom iPhone über den Kurzbefehl „Fundus+“,
  am Computer über Lesezeichen oder Chrome-Erweiterung; alles landet als normale Datei in Nextcloud
- **Favoriten, Tags, Filter** nach Art, Ordner, Zeitraum
- **Datenschutz**: arbeitet ohne Internet; Ortsnamen und Albumcover nur, wenn der Administrator
  es erlaubt und der Nutzer es einschaltet

## Dokumentation

| | Deutsch | English |
|---|---|---|
| Hilfe für Nutzer | [docs/HILFE.md](docs/HILFE.md) | [docs/HELP.md](docs/HELP.md) |
| Installation und Betrieb | [docs/INSTALL.md](docs/INSTALL.md) | – |
| Server-Einstellungen | [docs/SERVER.md](docs/SERVER.md) | – |
| Änderungen | [CHANGELOG.md](CHANGELOG.md) | – |
| Sicherheit | [SECURITY.md](SECURITY.md) | – |

## Voraussetzungen

- Nextcloud 28 bis 35 (Snap, Docker oder normale Installation), PHP 8.1 oder neuer
- für die Texterkennung: `ocrmypdf` mit Tesseract (`apt install ocrmypdf tesseract-ocr-deu`)

## Installation in Kürze

Ein Installer – eine Datei – richtet Fundus auf jedem Server mit Nextcloud ein:

```
bash fundus_installer_vX_Y_Z_B.sh
```

Er findet Nextcloud selbst, prüft seine Prüfsumme, bevor er etwas verändert, und richtet bei
Bedarf die Texterkennung ein. Einzelheiten: [docs/INSTALL.md](docs/INSTALL.md).

---

## In English

**Fundus** is a Nextcloud app that indexes every file of an account – names, contents and metadata
such as title, artist or place – and finds any of them in a fraction of a second, on the Nextcloud
page or in the standalone Fundus web app (PWA) for iPhone, iPad, Android and desktop. Google-like
search input, OCR for scanned PDFs, a music player, viewers for PDFs, images, videos, notes and
code, and quick capture of notes, links and photos. Everything stays on your own server.
User help: [docs/HELP.md](docs/HELP.md).

---

Autor: Jo Fabry · [jofabry.de](https://jofabry.de/index.html?project=projekt-fundus) · [Fehler melden / report a bug](https://github.com/Sergeij2000/fundus/issues)
