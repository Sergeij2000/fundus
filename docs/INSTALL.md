# Fundus – Einrichten, Bauen, Installieren

Fundus ist eine Nextcloud-App (reines PHP, keine Zusatzdienste). Sie liest die Dateien jedes
Benutzers im Hintergrund ein, stellt eine Suche mit Filtern bereit und bringt MiniMark als
Anzeige und Editor für Markdown-Dateien mit.

| | Wo |
|---|---|
| **Entwicklung/Build** | Mac, Projektordner `~/Electron/Fundus` (mit `tools/`) |
| **Betrieb** | Server (cloud.example.com), Nextcloud als Snap, App in `/var/snap/nextcloud/current/nextcloud/extra-apps/fundus` |

---

## 1. Einmalig einrichten

### 1.1 Mac
```sh
brew install composer lftp
mkdir -p ~/Electron/Fundus && cd ~/Electron/Fundus
unzip -j ~/Downloads/fundus_v1_0_0_2.zip 'fundus/tools/update_fundus.sh' -d tools
SFTP_PASS='xxxxx' ./tools/update_fundus.sh --init ~/Downloads/fundus_v1_0_0_2.zip
```
- **composer** holt die freigegebenen PHP-Bibliotheken: `fivefilters/readability.php` und `league/html-to-markdown`
  (Webseiten als Markdown sichern), `smalot/pdfparser` (Text aus PDFs) und
  `wamania/php-stemmer` (deutsche und englische Wortformen: „Rechnungen“ findet „Rechnung“, „invoices“ findet „invoice“). Ohne composer läuft
  Fundus trotzdem – PDFs dann nur über den Namen, einfache Wortformen.
- **lftp** lädt die App auf den Server.
- `--init` richtet den leeren Ordner `~/Electron/Fundus` als Projekt ein (nur beim ersten Mal).

### 1.2 Server
- PHP-Erweiterungen `zip` und `exif` (im Snap vorhanden, `exif` geprüft am 24.11.2026)
- Nextcloud-Cron aktiv (bringt der Snap mit)
- Nichts vorzubereiten: Der Installer ist eine einzige Datei, die die ganze App mitbringt.

---

## 2. Neue Version (Mac)

```sh
cd ~/Electron/Fundus
SFTP_PASS='xxxxx' ./tools/update_fundus.sh ~/Downloads/fundus_v1_0_0_2.zip
```

Das Skript
1. prüft das Paket (Version in `info.xml`, `js/fundus.js`, Skript und ZIP-Name gleich; vor einem
   Rückschritt fragt es nach),
2. aktualisiert das Projekt – kopiert nur, was sich unterscheidet; Dateien, die nicht mehr im Paket
   liegen, meldet es als „VERWAIST“ (nicht gelöscht, nicht hochgeladen),
3. holt die PHP-Bibliotheken (`composer install` → `vendor/`),
4. packt alles (App, PHP-Bibliotheken, iPhone-Kurzbefehl) in **eine** Datei
   `fundus_installer_vX_Y_Z_B.sh` und legt sie neben das ZIP (ältere Installer dort werden gelöscht),
5. lädt sie nach `~/Downloads` auf dem Server (erst unter vorläufigem Namen, dann umbenannt; ältere
   Installer und der frühere Upload-Ordner `~/Downloads/fundus` werden gelöscht) und vergleicht zur Probe die Größe,
6. meldet sich am Ende per Mitteilung auf dem Mac und Push aufs iPhone (ntfy, wie bei MiniMark).

Läuft im Paket eine neuere Fassung des Skripts mit, startet es sich damit neu.

| Option | Wirkung |
| --- | --- |
| `SFTP_PASS=…` | Passwort (ohne: verdeckte Abfrage; Enter = SSH-Schlüssel) |
| `SFTP_USER=…` | anderer Benutzer (Standard `BENUTZER`) |
| `SFTP_URL=…` | anderes Ziel `host[:port]/pfad` (Standard `server.example.com:22/home/BENUTZER/Downloads`) |
| `--no-composer` | PHP-Bibliotheken nicht holen |
| `--no-upload` | Projekt aktualisieren und Installer bauen, nichts hochladen |
| `--upload-only` | Installer aus dem Projektstand bauen und hochladen (z. B. nach abgebrochener Übertragung) |
| `--init` | leeren Ordner als Projekt einrichten |
| `--no-notify` | keine Meldung am Ende |
| `-h`, `--help` | Hilfe |

---

## 3. Installieren (Server)

```sh
ssh mein-server
bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh
```
Ohne root fragt der Installer selbst nach `sudo`. Er prüft zuerst eine Prüfsumme: Ist die Datei
unvollständig übertragen, bricht er ab, bevor er etwas verändert.

**Anderer Server:** Nur diese eine Datei dorthin kopieren und genauso starten. Der Installer findet
Nextcloud selbst – als Snap oder als normale Installation (z. B. `/var/www/nextcloud`; `occ` läuft dann
als Besitzer der Nextcloud-Dateien, die App kommt in den beschreibbaren App-Ordner, meist `custom_apps`).
Findet er sie nicht oder mehrere: `--nextcloud=/pfad/zu/nextcloud`. Der iPhone-Kurzbefehl im Installer passt
für jeden Server: Er fragt beim Hinzufügen auf dem iPhone einmal nach der Nextcloud-Adresse (vorbelegt mit
`https://nextcloud.com` – durch die eigene Adresse ersetzen). Ein älterer Kurzbefehl mit fest eingebauter
Adresse cloud.example.com wird auf anderen Servern nicht angeboten.

| Option | Wirkung |
| --- | --- |
| `--nextcloud=PFAD` | Nextcloud-Ordner (mit `occ`), wenn er nicht von selbst gefunden wird |
| `--index-now` | Nach der Installation sofort alles einlesen, statt auf den Cron zu warten |
| `-h`, `--help` | Kurzhilfe |

Das Skript deaktiviert die alte App, ersetzt den Ordner, aktiviert die App wieder, holt nach, was
sich in den Sekunden ohne Fundus an Dateien geändert hat (geschrieben, gelöscht, verschoben), und zeigt
`fundus:status`. Die Installer-Datei bleibt liegen (der nächste Upload ersetzt sie). Dasselbe Skript liegt
als `tools/install_fundus.sh` in jedem App-Ordner und installiert dann diesen Ordner.

Außerdem prüft es den **MySQL-Speicher für Tabellen** und erhöht ihn bei Bedarf einmalig und dauerhaft
(2 GB ab 8 GB Arbeitsspeicher, 1 GB ab 4 GB) – Hintergrund, Messwerte und Rücknahme: README.md,
„MySQL-Speicher“.

### Update oder Erstinstallation – das Skript erkennt es selbst

**Fundus ist schon installiert (Update):**
1. Ein laufendes Einlesen (`fundus:index`) wird beendet, die App kurz deaktiviert.
2. Die neuen Dateien werden kopiert, die App wieder aktiviert – dabei passt Nextcloud die Datenbank an
   (neue Tabellen oder Spalten; kann bei großen Umbauten einige Minuten dauern).
3. PHP wird neu gestartet, damit auch der Browser sofort die neue Version bekommt.
4. Was sich währenddessen an Dateien geändert hat, wird nachgeholt; danach ein kurzer Einlese-Durchlauf.

**Fundus war noch nicht installiert (Erstinstallation):**
1. App kopieren und aktivieren – Nextcloud legt dabei die Tabellen `oc_fundus_*` an.
2. Der kurze Einlese-Durchlauf (höchstens 1 Minute) merkt, dass noch nie eingelesen wurde, und stellt
   **alle Dateien aller Benutzer** in die Warteschlange.
3. Den Rest liest der Nextcloud-Cron im Hintergrund ein (alle 5–10 Minuten je ein Durchlauf von höchstens
   4 Minuten). Sofort und vollständig: mit `--index-now` installieren oder danach `occ fundus:index`.

Voraussetzungen: Nextcloud als Snap oder normale Installation (sonst `--nextcloud=PFAD`), root oder sudo,
und der **Cron von Nextcloud** muss laufen (Verwaltungseinstellungen → Grundeinstellungen → Hintergrund-Aufgaben: „Cron“).

---

## 3a. Texterkennung (OCR) für gescannte PDFs – freiwillig

Nur auf einem eigenen Server (auf gehosteten Nextclouds gibt es kein ocrmypdf – dort bietet die
Fundus-Verwaltungsseite die Texterkennung gar nicht an). Der Installer erledigt alles:

- Ist ocrmypdf auf dem Server, richtet er bei jeder Installation den kleinen Dienst `fundus-ocr`
  ein bzw. aktualisiert ihn (systemd, nur 127.0.0.1:8783, mit Schlüssel), installiert bei Bedarf
  die deutsche Sprache und trägt Adresse und Schlüssel in Nextcloud ein.
- Zum ersten Einrichten (installiert ocrmypdf und Deutsch per apt): `bash ~/Downloads/fundus_installer_vX_Y_Z_B.sh --ocr`
- Nicht anfassen: `--no-ocr`.

Danach: Verwaltungseinstellungen → Fundus → „OCR-Erkennung“: zum Ausprobieren zuerst einen
kleinen Ordner eintragen (z. B. /Scans), Sprachen wählen, dann einschalten. Weitere Sprachen:
`sudo apt install tesseract-ocr-fra tesseract-ocr-spa` usw. (Englisch ist immer dabei).
Sicherheitsnetz: Bei jedem Fehler (ocrmypdf scheitert, Ergebnis unlesbar, andere Seitenzahl, viel kleiner oder größer als das Original, Speichern misslingt) hält die OCR-Erkennung an, schaltet sich aus und lässt die Datei unverändert; die Verwaltungsseite nennt Datei und Grund (auch im Nextcloud-Protokoll). Erst Wiedereinschalten setzt fort.
Warteschlange leeren: Knopf „Warteschlange leeren“ auf der Verwaltungsseite (zweimal klicken).
Von Hand (ohne Installer): `sudo bash …/extra-apps/fundus/tools/ocr/fundus_ocr_setup.sh`;
entfernen mit `--uninstall`. Nextcloud in Docker: `--bind 172.17.0.1 --occ "docker exec -u www-data nextcloud php occ"`.

## 3b. Ausliefern ohne Mac (Remote-Build) und App Store – freiwillig

Zwei Repositorys bei GitHub:

| Repository | sichtbar | Inhalt | wer liest |
|---|---|---|---|
| `fundus` | **öffentlich** | Quelltext (AGPL), README, docs/ (Installation, Hilfe deutsch und englisch, Server-Einstellungen), CHANGELOG, LICENSE, SECURITY, Fehler- und Wunschformulare, GitHub-Action für den App Store; je Version ein Commit und ein Tag `vX` | alle, App Store |
| `fundus-deploy` | **privat** | Zweig `deploy`: Installer und `manifest.json` der neuesten Version | nur dein Server |

Claude baut beides in seiner Umgebung (`tools/publish_fundus.sh`). Die Angaben des eigenen Servers
(Adresse, Benutzer, internes Netz, ntfy-Thema) werden im öffentlichen Repository ersetzt; bleibt eine
übrig, bricht der Build ab.

### Einmalig: eigener Server

1. Bei GitHub das **private**, leere Repository `fundus-deploy` anlegen.
2. Auf claude.ai GitHub verbinden und Claude Zugriff auf `fundus` und `fundus-deploy` geben.
3. Auf dem Server (nach dem Update auf 1.1.1.110):

        sudo bash /var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/deploy/fundus_deploy_setup.sh --repo=git@github.com:Sergeij2000/fundus-deploy.git

   (normale Installation: `…/apps/fundus/tools/deploy/…`). Das Skript zeigt
   - den **öffentlichen Schlüssel** → bei GitHub in `fundus-deploy` unter Settings → Deploy keys
     eintragen, „Allow write access“ **nicht** ankreuzen;
   - das **ntfy-Thema** → in der ntfy-App auf dem iPhone abonnieren.

Danach: Claude sagt „liegt bereit“, auf dem iPhone kommt „Fundus vX bereit“ mit den Änderungen und
dem Knopf **Installieren**. Ein Tipp – der Server installiert innerhalb von etwa 15 Sekunden und
meldet das Ergebnis. Protokoll: `journalctl -u fundus-deploy`, die letzte Installation in
`/var/lib/fundus-deploy/last_install.log`. Entfernen: `… fundus_deploy_setup.sh --uninstall`.

Nur der iPhone-Kurzbefehl „Fundus+“ braucht weiter den Mac (nur er kann ihn signieren). Ein Paket
ohne Kurzbefehl behält den installierten; ändert er sich, steht das in der ntfy-Nachricht.

### Einmalig: App Store

1. Bei GitHub das **öffentliche**, leere Repository `fundus` anlegen.
2. App-Zertifikat: `./tools/make_release.sh --csr` am Mac, `fundus.csr` per Pull Request bei
   github.com/nextcloud/app-certificate-requests einreichen, das zurückkommende Zertifikat als
   `fundus.crt` speichern; die App auf apps.nextcloud.com registrieren.
3. Im Repository `fundus` unter Settings → Environments die Umgebung **appstore** anlegen, dich als
   **Required reviewer** eintragen und drei Secrets setzen: `APP_PRIVATE_KEY` (Inhalt von
   `fundus.key`), `APP_PUBLIC_CRT` (Inhalt von `fundus.crt`), `APPSTORE_TOKEN` (apps.nextcloud.com →
   Konto → API-Token).

Danach: Jede Version **X.Y.Z.0** startet die Action „App Store“. Sie wartet auf deine Freigabe (in der
GitHub-App auf dem iPhone), baut und signiert `fundus-X.Y.Z.tar.gz`, legt es als GitHub-Release mit den
Änderungen ab und meldet es beim App Store an. Versionen mit einer Zahl > 0 am Ende bleiben nur bei dir.

## 4. Prüfen

```sh
sudo nextcloud.occ fundus:status
```

Erwartet:
- `PDF text: yes` und `German word forms: yes (Snowball)` – sonst fehlt `vendor/` (composer)
- `Photo data (EXIF): yes`, `Office files (zip): yes`
- `Waiting in queue` geht mit der Zeit gegen 0

Weitere Befehle:

| Befehl | Wirkung |
| --- | --- |
| `nextcloud.occ fundus:index` | Warteschlange jetzt am Stück abarbeiten; wartet auf einen laufenden Cron-Durchgang (`-w 10` Minuten). Alle 100 Dateien eine Zeile mit Tempo und langsamster Datei; `-v` jede Datei mit Dauer, `-m 10` höchstens 10 Minuten |
| `sudo nohup nextcloud.occ fundus:index > /tmp/fundus-index.log 2>&1 &` | dasselbe im Hintergrund (Terminal darf zu); Fortschritt: `tail /tmp/fundus-index.log` |
| `nextcloud.occ fundus:status --failed` | Dateien, deren Inhalt nicht gelesen werden konnte, mit Grund (mit `jo` nur die von jo) |
| `nextcloud.occ fundus:status --failed --retry` | dieselben noch einmal lesen lassen (nächster Hintergrundlauf oder `fundus:index`) |
| `nextcloud.occ fundus:scan jo` | Alle Dateien von jo neu vormerken |
| `nextcloud.occ fundus:scan --all` | Alle Benutzer |
| `nextcloud.occ fundus:scan --check` | Index gegen die Dateiliste prüfen (Gelöschtes, Verschobenes nachziehen) |
| `nextcloud.occ fundus:scan --all --since=<Unix-Zeit>` | nur seitdem geschriebene Dateien vormerken |

### MiniMark in Fundus
In Fundus ein Suchergebnis mit einer `.md`-Datei anklicken → MiniMark öffnet sich in einem eigenen
Browser-Tab mit der Datei. Ändern, ⌘S → die Datei ist in Nextcloud geändert.

Fehlen in MiniMark Handbuch oder Rechtschreibprüfung, leitet der Webserver `.md`-/`.dic`-Dateien
an Nextcloud weiter. Dagegen steht `fundus/minimark/.htaccess`; sie wirkt nur, wenn Apache
`.htaccess`-Dateien im App-Ordner liest.

---

## 4a. Fundus als App auf iPhone, iPad oder Mac

Fundus hat eine eigene App-Seite ohne Nextcloud-Oberfläche: `https://cloud.example.com/apps/fundus/app`
(je nach Server-Einstellung auch `…/index.php/apps/fundus/app`).

- **iPhone/iPad:** die Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
- **Mac:** in Safari „Ablage → Zum Dock hinzufügen“, in Chrome „Installieren“.
- Beim ersten Start „Bei Nextcloud anmelden“ tippen (Passwort und Bestätigungscode), danach bleibt die App
  angemeldet, bis Nextcloud die Anmeldung beendet.

## 4b. Erfassen (Clips)

- In der Fundus-App „+“ unten rechts, auf der Fundus-Seite in Nextcloud der Knopf „Erfassen“.
- Jeder Clip ist eine eigene Markdown-Datei mit Kopfangaben (Titel, Quelle, Datum, Schlagwörter), in einem Ordner
  nach Wahl: ein Name ohne „/“ liegt in `/Fundus`, „/Arbeit/Clips“ genau dort. Bilder gesicherter Seiten in
  den Clip verkleinert eingebettet (keine Bilddateien daneben; bis 1.0.2.23 lagen Originale in `.pictures/` –
  Aufräumen: `nextcloud.occ fundus:tidy-pictures BENUTZER [--delete]`). Arten: Notiz, Link,
  Auswahl, Vereinfachte Seite, Ganze Seite, Dokument.
- In der Liste sind Clips doppelt so hoch, mit einem kleinen Vorschaubild (immer das erste Bild im Clip –
  wer es austauscht, ändert die Vorschau mit); Filter „Clip“ zeigt nur sie.
- Mehrseitige Artikel (Golem u. Ä.): die weiteren Seiten kommen mit in den Clip – über den Lesezeichen-Knopf mit
  deiner Anmeldung (Knopf seit 1.0.2.23 einmal neu einrichten), bei eingegebener Adresse holt sie der Server.
- Filter „Nicht gelesen“ (App und Fundus-Seite): Dateien, deren Inhalt Fundus nicht lesen konnte, mit dem Grund
  in der Zeile (z. B. „zu groß zum Lesen“, „verschlüsselt“, „Fehler: …“).
- Lesezeichen-Knopf (Mac): Konto-Menü der App oder Knopf unten auf der Fundus-Seite → „Fundus+“ in
  die Lesezeichenleiste ziehen. Pop-ups für die gelesene Seite erlauben, falls der Browser fragt.
- Android (seit 1.0.2.55): Fundus-App in Chrome auf dem Startbildschirm installieren (Menü → „App installieren“ bzw.
  „Zum Startbildschirm hinzufügen“). Danach „Fundus“ im Teilen-Menü jeder App; eine Seite teilen öffnet den
  Erfassen-Dialog (der Server lädt die Seite – Bezahlschranken-Inhalte nur so weit öffentlich sichtbar).
- Chrome-Erweiterung (Mac/PC, seit 1.0.2.55): Fenster „Lesezeichen-Knopf“ → „Chrome-Erweiterung laden“
  (fundus-extension.zip), entpacken (Ordner dauerhaft aufheben), chrome://extensions → „Entwicklermodus“ an →
  „Entpackte Erweiterung laden“ → Ordner „fundus-extension“. Benutzen: Knopf (ggf. anpinnen), Rechtsklick
  „Fundus+“ oder Alt+Shift+F. Neue Version: neu laden, über den alten Ordner entpacken, in
  chrome://extensions bei der Erweiterung „Neu laden“.
- Kurzbefehl „Fundus+“ (iPhone/iPad, seit 1.0.2.34): macht im Teilen-Menü von Safari dasselbe wie der
  Lesezeichen-Knopf, im selben Tab; nach „Fertig“ geht es zurück zum Artikel. Einrichten:
  1. Das Update-Skript am Mac signiert ihn und lädt ihn mit der App hoch (nur neu signiert, wenn er sich
     geändert hat; liegt im Projekt unter `shortcut/`; braucht php und den Befehl `shortcuts`, beides auf dem
     Mac da). Ein Kurzbefehl für alle Server.
  2. Auf dem iPhone in der Fundus-App: „Fundus+ verwalten“ → „iOS-Kurzbefehl laden“ → bei der Frage nach
     der Adresse die eigene Nextcloud-Adresse (z. B. `https://cloud.example.com`) eingeben → „Kurzbefehl
     hinzufügen“ (einen älteren vorher löschen). Nur Webseiten – Fotos werden mit der „+“-Taste erfasst
     (der Foto-Weg über den Kurzbefehl, 1.0.4.48–57, ist seit 1.0.4.58 wieder entfernt).
  3. Auf dem iPhone: Einstellungen → Apps → Kurzbefehle → Erweitert → „Ausführen von Skripten erlauben“ einschalten.
  4. Benutzen: Artikel in Safari → Teilen → „Fundus+“. Beim ersten Mal je Website fragt iOS, ob der
     Kurzbefehl auf die Seite zugreifen darf → „Immer erlauben“.
  Ändert sich der Lesezeichen-Knopf, signiert das Update-Skript neu und sagt es am Ende; dann den Kurzbefehl
  auf dem iPhone erneut laden.
- „Vereinfachte Seite“ und „Ganze Seite“ brauchen die Bibliotheken `fivefilters/readability.php` und
  `league/html-to-markdown` (holt `update_fundus.sh` per composer). Fehlen sie, sind beide ausgegraut.

## 5. Deinstallieren und neu installieren

```sh
sudo nextcloud.occ app:remove fundus
```
(oder in Nextcloud unter Apps: Fundus „Deaktivieren“, dann „Entfernen“)

**Was bleibt:** Nextcloud löscht beim Entfernen einer App deren Datenbanktabellen nicht, und Fundus hat
keinen eigenen Aufräumschritt. Die Tabellen `oc_fundus_*` bleiben also erhalten – Index, Warteschlange,
Ausschlüsse und Pins. Nextcloud merkt sich außerdem, dass sie schon angelegt sind. Der Ordner `/Fundus`
der Benutzer (Clips, Notizen) bleibt ohnehin unberührt.

**Was eventuell verloren geht:** die App-Einstellungen von Fundus. `occ app:remove` ohne `--keep-data`
löscht sie, beim Entfernen in der Apps-Verwaltung ist das nicht sicher. Dazu gehört der Vermerk „schon
einmal komplett eingelesen“ und was in der Fundus-Verwaltung eingestellt war (dann wieder Standard).
Behalten: `sudo nextcloud.occ app:remove fundus --keep-data`.

**Neu installieren:** einfach wieder das Installationsskript starten (Abschnitt 3). Fundus benutzt die
vorhandenen Tabellen weiter; Pins und Ausschlüsse sind wieder da. Fehlt der Vermerk „schon einmal
komplett eingelesen“, stellt Fundus einmal alle Dateien in die Warteschlange und prüft sie – das dauert
eine Weile, zerstört aber nichts.

**Ganz von vorn** (ohne alte Daten): nach dem Entfernen die Tabellen `oc_fundus_*` von Hand löschen
und die Zeilen von Fundus in `oc_migrations` (`app = 'fundus'`) entfernen – sonst legt Nextcloud die
Tabellen beim nächsten Aktivieren nicht wieder an. Auf dem echten Server nicht empfohlen.

**Schonender Test des Installationswegs:** App in Nextcloud deaktivieren und entfernen, dann das
Installationsskript starten. Die Dateien werden wie bei einer Erstinstallation kopiert, die vorhandenen
Tabellen weiterbenutzt.

---

Stand: v1.1.1.111
