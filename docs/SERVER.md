# Fundus – Server-Einstellungen


## MySQL-Speicher (innodb_buffer_pool_size)

**Was:** Der Arbeitsspeicher, den MySQL für Tabellen nutzt. Im Nextcloud-Snap ist er ab Werk
128 MB groß – zu klein für Nextclouds Dateiliste und Fundus' Index (zusammen mehrere hundert MB).
MySQL muss dann fast bei jeder Änderung auf die Platte; das Einlesen der Inhalte kriecht.

**Gemessen (25.11.2026, cloud.example.com, 14 GB RAM):** mit 128 MB rund 21 Dateien/Minute
(Quelltext-Dateien), nach Umbau des Wortverzeichnisses (1.0.0.75) rund 80, dazu 2 GB Speicher.

**Automatisch:** `tools/install_fundus.sh` prüft den Wert bei jeder Installation (ab 1.0.0.76) und
erhöht ihn, wenn er kleiner ist als

| Arbeitsspeicher des Servers | MySQL-Speicher |
|---|---|
| ab 8 GB | 2 GB |
| ab 4 GB | 1 GB |
| darunter | unverändert |

Er wird nie verkleinert. Die Ausgabe steht in Schritt 3 („MySQL-Speicher für Tabellen prüfen“).

**Von Hand** (dasselbe, z. B. ohne Installation):

```
free -g                                     # Speicher des Servers ("gesamt")
sudo nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = 2147483648"   # 2 GB
sudo nextcloud.mysql-client -e "SHOW VARIABLES LIKE 'innodb_buffer_pool_size'"      # prüfen
```

- Wirkt sofort, ohne Neustart und ohne Unterbrechung; MySQL füllt den Speicher nach und nach.
- `SET PERSIST` speichert den Wert in MySQLs eigenem Datenverzeichnis (`mysqld-auto.cnf`): er
  übersteht Neustarts und Snap-Updates. Die Einstelldatei des Snaps (`/snap/nextcloud/current/my.cnf`)
  ist schreibgeschützt und bleibt unberührt.
- Zurücknehmen: `sudo nextcloud.mysql-client -e "RESET PERSIST innodb_buffer_pool_size"` – ab dem
  nächsten MySQL-Neustart gilt wieder der Standard (sofort: zusätzlich
  `SET GLOBAL innodb_buffer_pool_size = 134217728`).

Davon profitiert ganz Nextcloud (die Dateiliste liegt dann ebenfalls im Speicher), nicht nur Fundus.

## Internetdienste (Verwaltungseinstellungen → Fundus)

Fundus arbeitet ohne Internet. Ortsnamen für Fotos (OpenStreetMap Nominatim) und Albumcover
(MusicBrainz/Cover Art Archive, Deezer, Apple) fragt es nur nach, wenn ein Administrator das
erlaubt und der Nutzer es in der App einschaltet. Eine neue Installation startet mit allen
Internetdiensten aus; eine bestehende behält beim Update alles erlaubt.

