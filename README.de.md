# Fundus

**Finde alles in deiner Nextcloud.** · [English](README.md)

Du weißt, dass du das Dokument hast. Aber wo? Fundus sucht in all deinen Dateien, nicht nur nach dem Namen, sondern auch nach dem Inhalt: in Dokumenten, Fotos, Musik, Notizen und auf Wunsch in deinen E-Mails. Ein Wort genügt.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/de-search-dark.webp"><img src="img/help/de-search-light.webp" alt="Suche nach „rechnung“: links die Treffer, rechts das Dokument an der Fundstelle" width="85%"></picture>

Fundus ist eine App für deine [Nextcloud](https://nextcloud.com). Alles läuft auf deinem eigenen Server. Deine Dateien bleiben, wo sie sind, und niemand sonst bekommt sie zu sehen.

Aktuelle Version: **1.3.3.18** · [Was ist neu?](CHANGELOG.md) · Kostenlos und quelloffen ([AGPL-3.0](LICENSE))

## Was du mit Fundus machst

### Suchen

Tippe ein Wort ein. Fundus zeigt jedes PDF, jeden Brief, jede Notiz, jedes Foto und jede Mail, in der es vorkommt, und öffnet das Dokument gleich an der richtigen Stelle. „Rechnung“ findet auch „Rechnungen“, „mueller“ auch „Müller“.

Wer genauer suchen will, kann das auch: mit Anführungszeichen, `ODER`, einem Minus vor dem Wort oder einem Zeitraum. Ein **?** im Suchfeld zeigt alle Möglichkeiten.

### Ordnen lassen

Fundus erkennt Rechnungen, Verträge, Versicherungsscheine und vieles mehr und ordnet sie in Ablageordner ein, wie im Regal. Du bestimmst, welche Ordner es gibt. Verschoben wird dabei nichts.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/de-filing-dark.webp"><img src="img/help/de-filing-light.webp" alt="Die Ablage mit den Ablageordnern" width="75%"></picture>

### Alles an einem Ort ansehen

PDFs, Fotos, Videos, Notizen, Programmcode und Mails öffnen sich direkt in Fundus. Notizen schreibst du dort auch. Für Musik gibt es einen Player, der weiterläuft, während du suchst.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/de-music-player-dark.webp"><img src="img/help/de-music-player-light.webp" alt="Ein Album und der Player" width="75%"></picture>

### Sammeln

Eine Webseite, die du behalten möchtest, eine schnelle Notiz, ein paar Fotos: Fundus nimmt alles auf und legt es als ganz normale Datei in deine Nextcloud. Am Computer genügt ein Klick auf ein Lesezeichen, auf dem Handy das Teilen-Menü.

### Mails mitsuchen

Trägst du dein Postfach ein, stehen deine Mails zwischen deinen Dateien. Sie bleiben auf deinem Mailserver.

### Gescannte Seiten lesen

Ein Scan ist zunächst nur ein Bild. Mit der Texterkennung liest Fundus ihn, und du findest auch den eingescannten Brief von 2014 wieder.

## So fängst du an

1. In Nextcloud auf dein Profilbild → **Apps**, nach „Fundus“ suchen und **Herunterladen und aktivieren** wählen.
2. **Fundus** oben in der Leiste öffnen. Es liest jetzt deine Dateien ein. Du musst nichts weiter tun.
3. Ein Wort eintippen. Fertig.

Wie du Ablageordner, Texterkennung und dein Postfach einrichtest, zeigt die [Hilfe](docs/HILFE.md#fh-setup) Schritt für Schritt mit Bildern.

> **Auch als App:** Fundus lässt sich auf iPhone, iPad, Android und Computer wie eine App installieren. Auf der Fundus-Seite links oben das Zahnrad → **Fundus im Browser öffnen/installieren**.

## Was du brauchst

| | |
|---|---|
| Nextcloud | Version 33 bis 35, egal ob Snap, Docker, All-in-One oder normal installiert |
| PHP | 8.1 oder neuer, das bringt Nextcloud meist schon mit |
| Für die Texterkennung | Zugang zum Server. Fundus zeigt dir den passenden Befehl |

## Deine Daten bleiben bei dir

- Fundus arbeitet nur auf deinem Server. Es gibt keinen fremden Dienst im Hintergrund.
- Ins Internet geht Fundus nur, wenn du es erlaubst, zum Beispiel für Ortsnamen zu Fotos, für Albumcover oder für eine KI, die dem Administrator beim Einrichten der Ablage hilft.
- Jeder Benutzer findet nur seine eigenen Dateien und was andere mit ihm teilen.
- Dateien aus privaten Ordnern zeigt Fundus erst nach einem eigenen Passwort.

## Mehr lesen

| | |
|---|---|
| [Hilfe](docs/HILFE.md) | alles, was Fundus kann, mit Bildern |
| [Installation](docs/INSTALLATION.md) | App-Store, Installer, Texterkennung, Aktualisieren, Entfernen |
| [Änderungen](CHANGELOG.md) | was in jeder Version neu ist |
| [Sicherheit](SECURITY.md) | wie du eine Schwachstelle meldest |
| [Für Entwickler](docs/DEVELOPMENT.md) | selbst bauen und prüfen (englisch) |

## Etwas klappt nicht?

Sieh zuerst in der Hilfe unter [Wenn etwas nicht klappt](docs/HILFE.md#fh-good) nach. Hilft das nicht, [melde den Fehler hier](https://github.com/Sergeij2000/fundus/issues). Gern auch auf Deutsch.

---

Fundus ist von Jo Fabry · [jofabry.de](https://jofabry.de/index.html?project=projekt-fundus) · entstanden mit Hilfe von Anthropic Claude
