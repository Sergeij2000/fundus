# Fundus installieren

[English](INSTALL.md)

Es gibt zwei Wege. Beide führen zum selben Fundus:

| Weg | Für wen |
|---|---|
| [Aus dem App-Store](#store) | für alle. Zwei Klicks in Nextcloud |
| [Mit dem Installer](#installer) | wenn du Zugang zum Server hast und alles auf einmal einrichten willst, auch die Texterkennung |

<a id="store"></a>

## Aus dem App-Store

1. Als Administrator in Nextcloud anmelden.
2. Oben rechts auf das Profilbild → **Apps**.
3. Nach „Fundus“ suchen und **Herunterladen und aktivieren** wählen.

Das war es schon. Fundus steht jetzt oben in der Leiste und liest die Dateien im Hintergrund ein. Wie es weitergeht, zeigt [Fundus einrichten](HILFE.md#fh-setup).

> **Es passiert nichts?** Die Hintergrundaufgaben von Nextcloud sollten auf **Cron** stehen (Verwaltung → Grundeinstellungen).

<a id="installer"></a>

## Mit dem Installer

Der Installer ist eine einzige Datei. Er findet deine Nextcloud von selbst, egal ob Snap, Docker, All-in-One oder normal installiert.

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

> **Docker und All-in-One:** Starte den Installer auf dem Server selbst, nicht im Container.

## Texterkennung nachträglich einrichten

Hast du Fundus aus dem App-Store, fehlt die Texterkennung noch. Unter Verwaltung → **Fundus** → **Erfassen** steht der fertige Befehl für deinen Server. [So geht es](HILFE.md#fh-setup-ocr).

Weitere Sprachen installierst du auf dem Server nach, zum Beispiel Französisch:

```
sudo apt install tesseract-ocr-fra
```

Danach die Sprache auf der Verwaltungsseite ankreuzen.

> **Docker mit Firewall?** Der Container muss die Texterkennung auf dem Server erreichen können. Mit `ufw` gibst du den Weg so frei: `sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp`

## Aktualisieren

- **App-Store:** Nextcloud meldet neue Versionen selbst. Unter **Apps** auf **Aktualisieren** klicken.
- **Installer:** den neuen Installer herunterladen und genauso starten. Er merkt, dass Fundus schon da ist, und behält alles bei.

Hat sich der Index geändert, baut Fundus ihn danach im Hintergrund um. Suchen kannst du währenddessen weiter.

## Entfernen

In Nextcloud unter **Apps** bei Fundus auf **Deaktivieren** und dann auf **Entfernen**.

Deine Dateien und alles, was du mit Fundus gesammelt hast, bleiben erhalten. Auch der Suchindex bleibt in der Datenbank liegen. Installierst du Fundus wieder, macht es dort weiter.

Die Texterkennung entfernst du auf dem Server, **bevor** du Fundus entfernst. Beim Snap zum Beispiel so:

```
sudo bash /var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/ocr/fundus_ocr_setup.sh --uninstall
```

## Läuft alles?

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

Bei einer normalen Installation steht statt `sudo nextcloud.occ` meist `sudo -u www-data php /var/www/nextcloud/occ`.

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
