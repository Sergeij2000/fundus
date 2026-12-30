# Installation: für Fortgeschrittene

[English](INSTALL.md)

> **Neu hier?** Dann bist du beim [Schnellstart](QUICKSTART.de.md) richtig. Er führt dich in kleinen Schritten vom App-Store bis zur ersten Suche. Die meisten brauchen diese Seite nie.

Hier steht, was du nur für besondere Fälle brauchst:

- [Installer](#installer): Fundus ohne den App-Store installieren
- [Zwischenversionen](#prerelease): Neues früher bekommen
- [Texterkennung](#ocr): weitere Sprachen, Firewall, andere Systeme
- [Befehle auf dem Server](#commands)
- [Fundus ist langsam?](#slow)
- [Entfernen](#remove): nur die App oder auch alle Einträge in der Datenbank

<a id="installer"></a>

## Mit dem Installer

Hast du Fundus aus dem App-Store, brauchst du den Installer nicht.

Er ist eine einzige Datei. Er findet deine Nextcloud von selbst, egal ob Snap, Docker, All-in-One oder normal installiert.

1. Unter [Releases](https://github.com/Sergeij2000/fundus/releases/latest) die Datei `fundus_installer_….sh` herunterladen.
2. Sie auf deinen Server kopieren.
3. Dort ein Terminal öffnen und eingeben:

```
bash fundus_installer_….sh --ocr
```

Der Zusatz `--ocr` richtet auch gleich die Texterkennung ein. Lass ihn weg, wenn du sie nicht brauchst.

Bevor der Installer etwas ändert, prüft er, ob die Datei vollständig ist. Er fragt selbst nach dem Administrator-Passwort des Servers.

| Zusatz | Wozu |
|---|---|
| `--ocr` | Texterkennung mit einrichten |
| `--no-ocr` | eine vorhandene Texterkennung nicht anfassen |
| `--index-now` | alle Dateien sofort einlesen, statt auf den Hintergrund zu warten |
| `--nextcloud=PFAD` | falls er deine Nextcloud nicht von selbst findet |
| `--docker=NAME` | falls mehrere Nextcloud-Container laufen |
| `--remove-all` | Fundus [vollständig entfernen](#remove), auch aus der Datenbank |

> **Docker und All-in-One:** Starte den Installer auf dem Server selbst, nicht im Container. Mit All-in-One 15.3.2 ist das am 26. Dezember 2026 erprobt.

**Aktualisieren:** den neuen Installer herunterladen und genauso starten. Einstellungen, Ablage und Suchindex bleiben erhalten, eine vorhandene Texterkennung wird gleich mit aktualisiert.

<a id="prerelease"></a>

## Zwischenversionen

Im App-Store erscheinen nur die fertigen Versionen, zum Beispiel **1.3.3**. Dazwischen gibt es auf GitHub Zwischenversionen, zum Beispiel **1.3.3 (23)**. Sie bringen Neues früher, sind aber weniger lange erprobt.

> **Vorher ein Backup machen.** Zurück auf eine ältere Version geht es nicht.

1. Unter [Releases](https://github.com/Sergeij2000/fundus/releases) die gewünschte Version suchen. Zwischenversionen tragen das Schild **Pre-release**.
2. Unter **Assets** auf die Datei klicken, die mit `fundus_installer_` beginnt.
3. An deinem Computer ein Terminal öffnen und die Datei auf den Server kopieren. `NAME`, `ADRESSE` und die `X` ersetzen, der Doppelpunkt am Ende bleibt stehen:

   ```
   scp ~/Downloads/fundus_installer_vX_X_X_X.sh NAME@ADRESSE:
   ```

4. Mit dem Server verbinden und den Installer starten:

   ```
   ssh NAME@ADRESSE
   bash fundus_installer_vX_X_X_X.sh
   ```

Am Ende steht `Done in … s – Fundus v… is installed.` Die nächste höhere Version aus dem App-Store bietet dir Nextcloud danach wie gewohnt an.

| Was du siehst | Was du tust |
|---|---|
| `No such file or directory` | Der Dateiname ist vertippt, oder die Datei liegt woanders. `ls` zeigt, was da ist. |
| `installer incomplete or damaged` | Die Datei kam nicht vollständig an. Noch einmal herunterladen und kopieren. |
| `app:disable failed – nothing changed` | Prüfen, ob die Nextcloud läuft, dann noch einmal starten. |
| `PHP in the container not found` | In der Oberfläche von All-in-One „Stop containers“ und danach „Start containers“ klicken. |

<a id="ocr"></a>

## Texterkennung

Wie du sie einrichtest, steht im [Schnellstart](QUICKSTART.de.md#ocr).

**Weitere Sprachen** installierst du auf dem Server nach, zum Beispiel Französisch. Danach kreuzt du die Sprache auf der Verwaltungsseite an:

```
sudo apt install tesseract-ocr-fra
```

**Docker mit Firewall:** Der Container muss die Texterkennung auf dem Server erreichen können. Mit `ufw` gibst du den Weg so frei:

```
sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp
```

**Kein Debian oder Ubuntu:** Der erste Teil des Befehls (`apt …`) ist für diese Systeme gemacht. Auf anderen installierst du die genannten Programme mit der Paketverwaltung deines Systems und führst dann alles nach dem ersten `&&` aus.

**Meldungen der Texterkennung** zeigt `sudo journalctl -u fundus-ocr -n 20 --no-pager`.

<a id="commands"></a>

## Befehle auf dem Server

Auf dem Server zeigt dieser Befehl den Stand (hier für den Snap):

```
sudo nextcloud.occ fundus:status
```

„Waiting in queue“ sagt, wie viele Dateien noch warten. Die Zahl geht mit der Zeit gegen 0.

| Befehl | Was er macht |
|---|---|
| `fundus:index` | liest jetzt sofort alles Wartende ein |
| `fundus:status --failed` | zeigt Dateien, die sich nicht lesen ließen, mit dem Grund |
| `fundus:status --failed --retry` | versucht diese Dateien noch einmal |
| `fundus:scan --all` | liest alle Dateien aller Benutzer neu ein |
| `fundus:mail` | zeigt den Stand der E-Mail-Konten |
| `fundus:optimize` | gibt freien Platz in der Datenbank zurück |
| `fundus:previews` | zählt Vorschaubilder, die Nextcloud verzeichnet hat, deren Bilddatei aber fehlt (ändert nichts) |
| `fundus:previews --repair` | entfernt nur diese Einträge, damit Nextcloud die Bilder neu erzeugt |
| `fundus:names` | wie oft Fundus Empfänger und Absender von PDFs findet, nur in Zahlen, ohne Namen |

Statt `sudo nextcloud.occ` schreibst du:

| Installation | Anfang des Befehls |
|---|---|
| All-in-One | `sudo docker exec --user www-data nextcloud-aio-nextcloud php occ` |
| normal installiert | meist `sudo -u www-data php /var/www/nextcloud/occ` |

<a id="slow"></a>

## Fundus ist langsam?

Bei sehr vielen Dateien braucht die Datenbank genug Arbeitsspeicher. Im Nextcloud-Snap sind es ab Werk nur 128 MB, das ist zu wenig. Der Installer erhöht den Wert beim Snap von selbst:

| Arbeitsspeicher des Servers | Speicher für die Datenbank |
|---|---|
| ab 16 GB | 4 GB |
| ab 8 GB | 2 GB |
| ab 4 GB | 1 GB |

Kam Fundus aus dem App-Store, stellst du ihn selbst ein. Dieses Beispiel gilt für 2 GB beim Snap:

```
sudo nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = 2147483648"
```

Das wirkt sofort und bleibt auch nach einem Neustart. Rückgängig machst du es mit `RESET PERSIST innodb_buffer_pool_size`.

<a id="remove"></a>

## Entfernen

### Nur die App

In Nextcloud unter **Apps** bei Fundus auf **Deaktivieren** und dann auf **Entfernen**.

Der Suchindex, die Ablage und die Einstellungen bleiben dabei in der Datenbank. Installierst du Fundus wieder, macht es dort weiter.

### Alles, auch die Einträge in der Datenbank

Das kann nur der Installer, auch wenn Fundus aus dem App-Store kam. Lade ihn unter [Releases](https://github.com/Sergeij2000/fundus/releases/latest) herunter, kopiere ihn auf den Server und gib dort ein:

```
bash fundus_installer_….sh --remove-all
```

Er fragt noch einmal nach. Erst wenn du `REMOVE` eintippst, entfernt er **für alle Benutzer endgültig**:

- die App und alle ihre Einträge in der Datenbank: Suchindex, Ablageordner und Regeln, Favoriten, Mailkonten, Privatbereich und alle Einstellungen
- die Vorschaubilder von Videos, erkannte Texte und Albumcover, die Fundus gespeichert hat
- den Dienst für die Texterkennung auf dem Server

**Deine Dateien bleiben**, auch alles im Ordner **Fundus**, also deine Notizen und gesammelten Seiten. PDFs, in die Fundus den erkannten Text eingefügt hat, behalten ihn.

Das funktioniert auch, wenn du Fundus in Nextcloud schon entfernt hast und nur noch die Einträge übrig sind. In Skripten überspringt `--remove-all --yes` die Frage.
