# Sicherheit

## Schwachstellen melden

Bitte nicht als öffentliches Issue, sondern per E-Mail an **info@jofabry.de** – mit Version,
Beschreibung und, wenn möglich, Schritten zum Nachvollziehen. Du bekommst eine Antwort, sobald
die Meldung geprüft ist.

## Grundsätze von Fundus

- Fundus gibt ohne Anmeldung bei Nextcloud keine Daten heraus.
- Alle Daten bleiben auf dem eigenen Server. Internetdienste (Ortsnamen, Albumcover) sind ab Werk
  aus und brauchen die Erlaubnis des Administrators und die Einwilligung des Nutzers.
- Die Texterkennung ersetzt eine Datei nur, wenn das Original im Versionsverlauf von Nextcloud liegt
  und das Ergebnis die Prüfungen besteht (gleiche Seitenzahl, lesbar, nicht fast leer).
- Der Installer prüft die Prüfsumme des Pakets, bevor er etwas verändert.

## Auslieferung (Deploy-Dienst)

Der optionale Deploy-Dienst auf dem Server baut nur Verbindungen nach außen auf. Er liest dieses
Repository mit einem Deploy-Schlüssel ohne Schreibrecht und installiert eine neue Version erst nach
einer Bestätigung auf dem iPhone (ntfy), nachdem er die Prüfsumme aus `manifest.json` verglichen
hat. Passwörter liegen weder im Repository noch beim Build.
