# MiniMark – Handbuch

Stand: Version 1.4.5 (6)

Dies ist das vollständige Handbuch zum Nachschlagen. Für den Alltag genügt die kurze [Hilfe mit Bildern](help.de.md).

MiniMark ist ein WYSIWYG-Editor für Markdown-Dateien (`.md`). Du schreibst wie in
einer Textverarbeitung, MiniMark speichert sauberes Markdown im Stil von GitHub.
Eine Datei, die du öffnest und ohne Änderung wieder speicherst, bleibt Byte für Byte
gleich. MiniMark behält auch deine Schreibweise bei, zum Beispiel `__fett__` statt
`**fett**` oder `*` statt `-` bei Aufzählungen.

## Inhalt

- [1. Web-Version und Desktop-App](#1-web-version-und-desktop-app)
- [2. Die Oberfläche](#2-die-oberfläche)
- [3. Dateien und Tabs](#3-dateien-und-tabs)
- [4. Schreiben und Formatieren](#4-schreiben-und-formatieren)
- [5. Links, Abschnitte und Anker](#5-links-abschnitte-und-anker)
- [6. Bilder](#6-bilder)
- [7. Tabellen](#7-tabellen)
- [8. Hinweisboxen, Fußnoten, Emojis](#8-hinweisboxen-fußnoten-emojis)
- [9. Inhalts- und Bildverzeichnis](#9-inhalts--und-bildverzeichnis)
- [10. Seitenleiste „Inhalt“ und „Bilder“](#10-seitenleiste-inhalt-und-bilder)
- [11. Markup-Ansicht und Textansicht](#11-markup-ansicht-und-textansicht)
- [12. Suchen und Ersetzen](#12-suchen-und-ersetzen)
- [13. Übersetzen mit DeepL](#13-übersetzen-mit-deepl)
- [14. KI-Assistent](#14-ki-assistent)
- [15. Einstellungen](#15-einstellungen)
- [16. Updates](#16-updates)
- [17. Tastenkürzel](#17-tastenkürzel)
- [18. Fehlermeldungen](#18-fehlermeldungen)
- [19. Erweitertes MD](#19-erweitertes-md)
- [20. MiniMark als Nextcloud-App](#20-minimark-als-nextcloud-app)
- [21. Lizenz](#21-lizenz)

## 1. Web-Version und Desktop-App

MiniMark gibt es in zwei Formen mit derselben Oberfläche:

| | Web-Version (PWA) | Desktop-App |
|---|---|---|
| Wo | im Browser unter minimark.jofabry.de, als App installierbar | Mac (`.dmg`, Apple Silicon und Intel), Windows (Installer), Linux (AppImage) |
| Menüs | Knopf „Datei“ in der Werkzeugleiste | echte Menüleiste |
| Dateien | über den Browser (Chrome/Edge speichern direkt in die Datei, andere Browser laden sie herunter) | direkt, mit Doppelklick im Finder/Explorer, „Zuletzt geöffnet“ (die letzten 15 Dateien, auch nach einem Neustart) |
| Verknüpfte Bilder (relative Pfade) | werden nicht angezeigt | werden angezeigt |
| Relative Links auf andere Dateien | öffnen nicht | `.md` öffnet in einem neuen Tab, andere Dateien mit dem zugehörigen Programm |
| Voraussetzungen | aktueller Browser (Chrome, Edge, Safari, Firefox) | Mac ab macOS 13 (Ventura) mit Apple- oder Intel-Chip; Windows 10/11 (64 Bit, auch ARM); Linux 64 Bit (x86_64 oder ARM) |

**Menüleiste der Desktop-App (wie in Word):** Ablage (auf Windows/Linux: Datei) · Bearbeiten ·
Darstellung (Seitenansicht und Vorschau Standard-MD mit Haken) · **Einfügen** (Bild, Tabelle, Formel, Fußnote, Link,
Emoji, Trennlinie, Seiten­umbruch, Leerseite, Inhalts- und Bildverzeichnis) · Format (Zeichen, Schrift › mit Schriftart,
Schriftgröße, Schriftfarbe und Hintergrundfarbe als Untermenüs samt Farbfeldern, Absatz, Listen, Einzug, Ausrichtung,
Hinweisbox, Zweispaltig, Bild › und Bildrahmen › wie der Rechtsklick aufs Bild, Erweitertes MD) · **Tabelle** (dazu dieselben Untermenüs wie der Rechtsklick in die Tabelle: Hintergrund (oben der Bereich Zelle/Zeile/Spalte/Tabelle/Streifen, darunter Farbfelder mit Haken an der aktuellen Farbe), Rahmen und Linien, Nummerierung, Darstellung, Zellen und Spalten, Textumbruch – mit Haken für die aktuelle Wahl, grau außerhalb einer Tabelle) · **Extras** (Rechtschreibung › mit Sprache und Autokorrektur,
Übersetzen mit DeepL › mit den Zielsprachen, Vergleichen, Bilder einbetten) · KI · Fenster · Hilfe. Ein Haken zeigt die
aktuelle Wahl an der Schreibmarke; was gerade nicht geht, ist grau. Einträge des Erweiterten MD (Schrift, Ausrichtung, Zweispaltig, Seitenumbruch …) sind auch ohne Erweitertes MD wählbar: dann fragt MiniMark, ob es eingeschaltet werden soll, und führt die Wahl danach aus. Genauso die Tastenkürzel (⌘L/⌘E/⌘R/⌘J, ⇧⌘. und ⇧⌘,, ⌘↩ außerhalb von Tabellen). In der
**Seitenansicht** sind Einfügen, Format und Tabelle grau – sie ist unveränderlich. **Tabelle einfügen …** öffnet wie in
Word einen kleinen Dialog mit Spalten und Zeilen (die letzte Größe wird gemerkt); der Tabellen-Knopf der Werkzeugleiste
behält sein Raster. Ohne DeepL-Schlüssel öffnet Extras › Übersetzen die Einstellungen.

Die Desktop-App ist auf Deutsch und Englisch ausgelegt. Texte, die vom eingebauten Browser-Kern stammen
(z. B. Teile des Kontextmenüs), erscheinen deshalb in einer dieser beiden Sprachen.

**Dialoge verschieben:** Jeder Dialog (Einstellungen, KI-Anbieter, Seite einrichten …) lässt sich an seiner dunklen
Titelleiste verschieben. MiniMark merkt sich die Stelle bis zum nächsten Start und öffnet den Dialog wieder dort.

**Über MiniMark** (Mac: Menü „MiniMark“): Reiter **Info** mit Version, Website-Link und Copyright, Reiter **Lizenzen** mit
den Lizenztexten der enthaltenen Komponenten (pdf.js, KaTeX, Mermaid, highlight.js, Hunspell) zum Auswählen. Esc schließt das Fenster. Es ist hell wie alle MiniMark-Dialoge.

Die Downloads der Desktop-App zeigt die Web-Version in einem Hinweis beim Start und in
den Einstellungen unter „Desktop-App › Downloads …“. Ein Klick auf **Herunterladen** lädt die
Datei mit Fortschrittsanzeige (Prozent und MB, × bricht ab); am Ende gibt der Browser sie in
seinen Download-Ordner. Beim Schließen des Dialogs oder der Seite während eines Downloads fragt
MiniMark nach. Neben jeder Plattform steht, wie oft MiniMark dafür schon heruntergeladen wurde
(abgeschlossene Downloads aus diesem Dialog, alle Versionen zusammen; gespeichert werden nur die Zahlen).

In diesem Handbuch stehen die Mac-Tasten (⌘ ⌥ ⇧ ⌃). Unter Windows und Linux gilt
**Strg** statt ⌘ und **Alt** statt ⌥. Die Tooltips in MiniMark zeigen immer die Tasten
des eigenen Systems.

## 2. Die Oberfläche

- **Tab-Zeile** ganz oben: links der Knopf für die Seitenleiste, dann die geöffneten
  Dokumente, rechts der Knopf zum Ein- und Ausklappen der Werkzeugleiste (Rahmen mit Balken) und ganz außen der
  Knopf für den KI-Assistenten (wenn eingerichtet).
- **Werkzeugleiste** als Ribbon: beschriftete Gruppen nebeneinander – **Datei** (ein Knopf mit dem Datei-Menü: Neuer Tab,
  Öffnen, Tabs klonen und vergleichen, Speichern, Speichern unter, Word-Dokument importieren, Als PDF-Dokument exportieren, Als Word-Dokument exportieren, Drucken, Seite einrichten, Bilder
  einbetten), **Absatz** (Absatzformat, Zitat, Hinweisbox, Trennlinie),
  **Schrift** (oben Schriftart, Größe, Farben und Formatierung entfernen; unten Fett, Kursiv, Unterstrichen,
  Durchgestrichen, Textmarker, Code, tief-/hochgestellt, Taste, Link), **Listen**, **Einfügen** (Tabelle, Bild, Bildverzeichnis, Spaltenausrichtung,
  Emoji, Inhaltsverzeichnis), **KI & Sprache** (KI und DeepL, wenn eingerichtet, sowie die Rechtschreibprüfung), **Ansicht**
  (Markup/Text, Seitenleiste, Suchen, Tabs vergleichen); ganz rechts Hilfe und Einstellungen.
  Passt die Leiste nicht in ein schmales Fenster, wandern die Gruppen von rechts nach links in
  das Menü **⋯ (Weitere Knöpfe)**.
  - **Einklappen:** Der Knopf mit Rahmen und Balken rechts in der Tab-Zeile klappt die Leiste ein. Sie
    erscheint dann schwebend, sobald die Maus an den oberen Rand des Textes oder auf die
    Tab-Zeile kommt. Verlässt die Maus dabei das Fenster, bleibt die Leiste stehen.
- **Textbereich:** liegt als abgerundete Karte zwischen den Seitenleisten. Das Dokument steht darin als helle Spalte in seiner Breite; links und rechts davon ist der
  Hintergrund dunkler. Die Zeile mit der Schreibmarke ist links mit einem kleinen Pfeil markiert
  (Markup-Ansicht orange, Textansicht blau).
- **Statuszeile** unten: „Zeile x, Spalte y“ (Position in der .md-Datei), „Nicht
  gespeichert“ bei Änderungen, rechts der **Zoom** und die Version.
  - **Zoom** `− 100 % +`: vergrößert oder verkleinert nur den Dokumentinhalt (50–200 %), nicht die Oberfläche.
    Klick auf die Prozentzahl = 100 %. Auch mit ⌘+ / ⌘- / ⌘0 und im Menü Darstellung. Der Zoom gilt nur für den aktuellen Tab,
    getrennt für Editor und Seitenansicht; MiniMark merkt ihn sich je Tab, neue Tabs beginnen mit 100 %.
    Mit zwei Fingern auf dem Touchpad (Pinch) zoomt es stufenlos; die Textzeile unter dem Mauszeiger bleibt stehen,
    auch wenn der Text neu umbricht.
- **Meldungen** erscheinen kurz unten in der Mitte.
- **Handbuch:** Der Fragezeichen-Knopf neben dem Zahnrad (Desktop-App auch Hilfe › MiniMark-Handbuch)
  öffnet die kurze Hilfe mit Bildern in einem neuen Tab, in der eingestellten Sprache. Links darin führen in dieses
  Handbuch. Beides gibt es auch ohne Verbindung. Ist MiniMark dunkel, zeigt die Hilfe dunkle Bilder; gedruckt werden die hellen.
- **Bedienung mit dem Finger** (iPad, iPhone, Android): Antippen wirkt wie ein Klick. **Ziehen** an einem Objekt,
  Anfasser, an einer Spaltengrenze oder an der Kante von Seitenleiste und KI-Fenster verschiebt bzw. ändert die Größe;
  sonst rollt der Finger die Seite. Anfasser und Kanten lassen sich auch knapp daneben greifen. **Langes Drücken**
  (½ s) ist der Rechtsklick und öffnet das Kontextmenü – auf Bildern, Formeln, Objekten, Tabs; im Text bleibt das
  Menü des Geräts (Kopieren/Einsetzen), MiniMarks Textmenü öffnet dort der kleine **„⋯“-Knopf** über der Schreibmarke.
  **Doppeltippen** ist der Doppelklick (z. B. Bild → Alternativtext). Kleine Eingabefelder (Alternativtext, Formel)
  haben einen **✓** zum Übernehmen. Der Link-Hinweis erscheint nach dem Antippen eines Links; ein Tippen darauf öffnet
  den Link. Mit einer **Tastatur am iPad** wirken gehaltene Tasten wie mit der Maus: ⌘-Tippen nimmt Objekte dazu,
  ⇧-Tippen einen Bereich, ⌘-Ziehen mit dem Finger markiert eine weitere Textstelle, ⌥ beim Loslassen kopiert.
  **Rechtsklick am iPad** (Zwei-Finger-Klick auf dem Trackpad, Maus): es kommt nur das Menü von iPadOS. MiniMarks
  Menüs: im Text **„⋯“** über der Schreibmarke, an Objekten der Knopf **…** rechts oben, am offenen Tab sein **„⋯“**.
  Solange die **Bildschirmtastatur** offen ist, klappt die Werkzeugleiste ein (danach wieder aus).
  Fehlersuche auf dem Gerät: Adresse mit `?touchlog` öffnen – unten links stehen die letzten Eingaben.

## 3. Dateien und Tabs

- **Neu:** ⌘T (Desktop-App) bzw. ⌥⌘T (Web-Version) öffnet einen leeren Tab. Neue Tabs erscheinen
  immer ganz rechts, auch für geöffnete Dateien, Handbuch, Changelog und Übersetzungen. In der
  Markup-Ansicht heißt der neue Tab „Unbenannt.md“, in der Textansicht „Unbenannt.txt“.
- **Öffnen:** ⌘O. In der Desktop-App auch per Doppelklick auf eine `.md`-Datei, über
  „Öffnen mit“ oder durch Ziehen auf das Fenster. Jede noch nicht geöffnete Datei bekommt einen **neuen Tab**
  (ein leerer, unveränderter Tab wird dafür genutzt); ist sie schon offen, wechselt MiniMark dorthin.
  Die Dateidialoge der Desktop-App merken sich den zuletzt benutzten Ordner (auch nach einem Neustart): Öffnen
  beginnt dort, Sichern im Ordner des Dokuments bzw. bei einem neuen Dokument ebenfalls im zuletzt benutzten.
- **In diesem Tab öffnen:** Rechtsklick auf den Tab › **Öffnen …** – das gewählte Dokument ersetzt das dort offene;
  bei ungesicherten Änderungen fragt MiniMark vorher (Speichern, Verwerfen, Abbrechen). ⇧⌘T holt das vorige
  zurück. Mehrere Dateien: die erste in diesen Tab, die weiteren in neue Tabs.
- **Textdateien (`.txt`):** lassen sich ebenso öffnen (Dateiauswahl „Markdown / Text“, in der
  Desktop-App auch „Öffnen mit“ – auf dem Mac ist MiniMark dafür als Programm für Textdateien
  eingetragen) und erscheinen gleich in der Textansicht – der Inhalt bleibt
  genau so, wie er ist – auch beim Drucken und als PDF.
- **Programm-Dateien (Code):** Dateien mit Programmen – z. B. `.c`, `.h`, `.cpp`, `.js`, `.ts`, `.py`, `.swift`,
  `.sh`, `.json`, `.yaml`, `.xml`, `.html`, `.sql`, Assembler (`.asm`, `.s`, `.inc`), BASIC (`.bas`, `.vbs`), Pascal/Delphi
  (`.pas`, `.dpr`), Fortran, Ada, Haskell, Erlang/Elixir, Scala, Dart, Julia, Lisp/Scheme/Clojure, OCaml/F#, PowerShell,
  Batch-Dateien, Groovy/Gradle, CMake, Nginx-/Apache-Konfiguration, Protobuf, LaTeX, VHDL/Verilog, Arduino – alle Sprachen
  von highlight.js mit einer üblichen Endung (rund 190) – öffnen über ⌘O (Dateityp „Code“)
  ebenfalls in der Textansicht, mit Farben wie in Codeblöcken. Die Endung bestimmt die Sprache (`.m` ist Objective-C, `.pl`
  Perl, `.s` ARM- und `.asm`/`.inc` x86-Assembler, `.v` Verilog, `.pp` Pascal). Eine Sprache jenseits der gängigsten lädt ihre
  Farben, wenn die erste Datei dieser Sprache geöffnet wird (einmal online, danach auch offline). Codeblöcke (```asm …)
  kennen dieselben Sprachen. Gespeichert wird
  Zeichen für Zeichen, „Speichern unter“ behält die Endung. Gestaltungs-Werkzeuge, die Menüs Einfügen, Format und
  Tabelle sowie die Tastenkürzel für Formate sind dabei gesperrt, die Markup-Ansicht ebenso; ⇥ rückt ein wie die
  Datei (Tabulator oder Leerzeichen). Drucken und „Als PDF-Dokument“ zeigen die Datei farbig über so viele Seiten wie nötig. „Tabs vergleichen“ geht auch hier.
  Ab 1 MB ohne Farben. Gefundenes ist auch hier gelb markiert, der aktuelle Treffer orange – bei jeder Dateigröße (über 3 MB erscheinen die Markierungen nach einem Augenblick).
  Word, HTML und E-Book gibt es nur für Markdown-Dokumente (hier grau). Die Seitenleiste „Inhalt“ bleibt leer.
  Wer ein Dokument unter einer Code-Endung sichert, ist gleich in der Textansicht mit Farben; ein neuer Tab ist wieder Markdown.
- **Dateien, die nicht nur Text sind:** Hängen hinter dem Text Binärdaten (z. B. ein Installationsskript mit eingepacktem
  Archiv), zeigt MiniMark den Text normal und bearbeitbar, die Binärdaten als eine Zeile `⟦Binärdaten, 14,2 MB – bleiben beim
  Speichern unverändert⟧`. Diese Zeile lässt sich nicht bearbeiten und wird nicht mitgespeichert – an ihrer Stelle schreibt
  MiniMark die Binärdaten Byte für Byte zurück. Käme der Text davor nicht genau so zurück (nicht UTF-8, gemischte Zeilenenden),
  öffnet die Datei nur zum Lesen, Speichern ist dann gesperrt. Einzelne unsichtbare Steuerzeichen im Text (etwa aus einer
  PDF-Umwandlung) entfernt MiniMark beim Öffnen, mit Hinweis; die Datei ändert sich erst beim Speichern. Der PDF-Import und alle
  anderen Importe schreiben keine Steuerzeichen mehr. Nicht geöffnet werden nur Dateien, die schon ab der ersten Zeile kein Text sind.
- **Lange eingebettete Daten** in Code- und Textdateien (z. B. eine JSON-Datei mit einem Logo oder einer ganzen PDF als
  Base64) zeigt MiniMark als eine Zeile `⟦Base64-Daten, 1,4 MB – bleiben beim Speichern unverändert⟧`. Sie lässt sich nicht
  bearbeiten; beim Speichern stehen die Daten Byte für Byte wieder in der Datei. Die Datei öffnet dadurch viel schneller, Farben
  und Suche überspringen die Daten. Steht so eine Zeile als gewöhnlicher Text in einem Dokument, bleibt sie einfach Text. Fehlen
  die Daten zu einer Zeile (z. B. aus einer alten Wiederherstellungskopie), überschreibt MiniMark die Datei nicht: Der Dialog
  **Nicht gespeichert** bietet **Als Kopie sichern …** an.
- **Word-Dokumente (`.docx`) importieren:** Datei-Menü › Import › „Word-Dokument (.docx) …“ (Desktop-App: Menü
  Ablage › Importieren), oder eine `.docx`-Datei öffnen bzw. auf das Fenster ziehen. MiniMark wandelt sie in einen
  neuen, noch nicht gesicherten Tab „Name.md“ um. Übernommen werden Überschriften, fett/kursiv/unterstrichen,
  durchgestrichen, hoch-/tiefgestellt, Farben und Hinterlegungen, Links, Listen, Tabellen (mit Zellfarben, verbundenen
  Zellen und ohne Rahmen), Zeilen mit Tabulatoren (als Tabelle ohne Rahmen mit engen Zeilen; von Hand nummerierte Zeilen wie „1.⇥Text“, „a)⇥Text“ oder „-⇥Text“ als Liste, „a)“ als Unterpunkt, eingerückte Zeilen darunter als Folgezeilen), Code (Formatvorlage „Vorformatierter Text“/„Code“ oder Absätze ganz in einer Schrift mit fester Zeichenbreite wie Consolas, Courier, Menlo – als Codeblock), Nummerierung wie in Word (läuft über Absätze dazwischen weiter), eingerückte Absätze und Codeblöcke direkt unter einem Listenpunkt als Teil dieses Punkts (Zeilen unter dem Punkt – die Liste läuft danach weiter), Einzüge, Ausrichtung, Bilder (eingebettet),
  Fußnoten, Formeln, Seitenumbrüche, zweispaltige Abschnitte sowie Seitenformat, Rand, Kopf- und Fußzeile (Text, mit
  Seitenzahl) und Schrift; ein Bild in Kopf- oder Fußzeile wird zum Logo oben bzw. unten, samt Textfarbe der Kopf-/Fußzeile; Tabellenrahmen kommen schwarz, gestrichelt oder grau wie in Word. Farbige Seitenflächen werden zum Seitenhintergrund (am Seitenumbruch), farbige Balken hinter einem Absatz zu dessen Hintergrund; kurze, ganz fette Zeilen in größerer Schrift werden zu Überschriften (eine direkt darunter folgende Zeile gilt als Untertitel) – die Ebene ergibt sich aus der Schriftgröße, zusammen mit den Überschriften-Formatvorlagen: größte Schrift = Ebene 1, gleich große = gleiche Ebene; ein Seitenumbruch mitten im Absatz bleibt erhalten, „Seite absichtlich freigelassen“ kommt auf eine eigene Seite. Textfelder kommen als umrandete Kästen in Leserichtung (mit Fett/Kursiv); was sich nicht übernehmen lässt, nennt ein Hinweis.
  Auch die Seitengestaltung je Word-Abschnitt kommt mit: weicht die Kopf- oder Fußzeile bzw. der Seitenhintergrund
  (Farbfläche oder einfarbiges, seitengroßes Bild hinter dem Text) eines Abschnitts ab, steht sie am Seitenumbruch davor;
  ein senkrecht mittig ausgerichteter erster Abschnitt wird zur Titelseite (mit eigener Kopf- und Fußzeile – stehen in
  deren Fußzeile mehrere Absätze, kommen die oberen unten auf die Titelseite); „Erste Seite anders“ mit leerer Kopf- und
  Fußzeile wird zu „Erste Seite ohne Kopf- und Fußzeile“; ein Abschnitt, der auf einer geraden Seite beginnt, zu „Auf
  linker Seite beginnen“; eine Seite nur mit „Seite absichtlich leer gelassen“ zur Leerseite; Spaltenumbrüche bleiben;
  ein Datumsfeld in Kopf- oder Fußzeile wird zu {heute}.
  Außerdem: Eine kurze, ganz fette Zeile in deutlich größerer Schrift als der Text (mindestens 2 pt, zentriert 1 pt; nicht mit
  Doppelpunkt am Ende) wird eine Überschrift. Ein in Word getipptes Inhaltsverzeichnis (Eintrag, Punkte, Seitenzahl) wird
  MiniMarks eigenes Verzeichnis. Haben Abschnitte verschiedene Ränder, gilt der kleinste. Eine farbig hinterlegte Titelzeile
  mit anders hinterlegten Absätzen darunter (z. B. die Kästen einer Notfall-Checkliste) wird eine Tabelle ohne Rahmen über die
  ganze Breite – Titel als Kopfzeile, nummerierte Punkte mit der Nummer in einer eigenen Spalte. **Zeichnungen** (mit
  Erweitertem MD) – Zeichenbereich, gruppierte Formen oder einzelne Formen auf leeren Absätzen, z. B. eine Airwork-Skizze –
  werden ein Bild mit Formen und Textfeldern darauf (ohne Bild darunter auf weißer Fläche): Linien und Pfeile (auch gedreht),
  Rechtecke, Ellipsen, Dreiecke, freie Kurven und Kästen mit Text samt Rahmen, Füllung und Schrift. Fehlt eine Schrift (z. B.
  „Arial Narrow“), springt eine ähnliche ein.
- **PDF-Dokumente importieren:** Datei-Menü › Import › „PDF-Dokument …“ (Desktop-App: Ablage › Importieren), oder eine
  `.pdf`-Datei einfach öffnen („Öffnen …“, „Öffnen mit“, auf das Fenster ziehen) – MiniMark erkennt sie und importiert sie.
  MiniMark macht daraus einen neuen, noch nicht gesicherten Tab „Name.md“ – mit denselben Bausteinen wie der Word-Import:
  - **Text:** Überschriften nach Schriftgröße (eine fette Zeile in Textgröße bleibt ein fetter Absatz), die Zeilen eines
    Absatzes zusammengefügt (auch am Zeilenende getrennte Wörter), fett und kursiv, zentrierter Text, Textfarben,
    Aufzählungen, nummerierte Listen und Checklisten; Zeilen ganz in Schreibmaschinenschrift werden Codeblöcke.
  - **Tabellen** aus Rahmenlinien oder bündig untereinander stehenden Spalten, mit Zeilen- und Zellfarben – auch ohne
    Linien (farbiger Kopfbalken über weißen Zellen, nummerierte Schritte in einer schmalen Nummernspalte, rechtsbündige
    Werte); Zeilen mit Tabstopps werden eine Tabelle ohne Linien. Eine Tabelle, die auf der nächsten Seite weitergeht,
    bleibt eine Tabelle. Alle Tabellen sind bearbeitbar.
  - **Gestaltung:** farbige Kästen (Überschriftenbalken, Notfallkästen) als Abschnitte mit Hintergrund, Seitenfarben,
    zweispaltige Seiten als zweispaltige Abschnitte, Zeichnungen aus Linien (Diagramme) als Bild, Seitenumbrüche dort,
    wo die PDF-Seite früh endet. Ein gedrucktes Inhaltsverzeichnis (Punktreihen oder rechtsbündige Seitenzahlen, auch über mehrere
    Seiten, umbrochene Einträge) wird MiniMarks eigenes Verzeichnis – verschachtelt nach Gliederungsnummer bzw. Einzug, die Einträge
    verlinkt mit ihren Überschriften (die Seitenzahlen kommen aus der Seitenansicht). Abbildungs- und Tabellenverzeichnisse werden
    eine Liste mit den gedruckten Seitenzahlen.
  - **Seite:** Seitenformat (A4, A5, Letter …), Rand (der kleinste im Dokument), Schriftart, Schriftgröße, Zeilenabstand,
    eine wiederkehrende Kopf- oder Fußzeile mit Seitenzahl (als „Seite {seite}“) und ein Logo, das auf jeder Seite an
    derselben Stelle steht. Andere wiederkehrende Kopf-/Fußzeilen und Seitenzahlen fallen weg.
  - **Bilder** kommen an ihrer Stelle und so breit wie in der PDF mit, Seiten ohne Text (Scans) als ganzes Bild.
  - **Gescannte Seiten mit Texterkennung** (unsichtbare Textebene, z. B. aus der iPhone-Scan-Funktion oder einem Scanner mit
    OCR): die Seite kommt als Bild, darunter „Erkannter Text (Seite n)“ – wie jede andere Seite gelesen, auch zwei- und
    dreispaltige Zeitschriftenseiten in Lesereihenfolge; Titel werden Überschrift 1, Zwischenüberschriften Überschrift 2. Die Güte hängt von der Texterkennung ab (Handschrift oft fehlerhaft);
    Seitenrand und Schriftgröße werden aus einem Scan nicht übernommen. Gilt auch für PDF-Anhänge der KI und „Mit Vorlage“.
  Für ein Nachbauen im Stil einer Vorlage: „Mit Vorlage …“ (nächster Punkt). Verwendet pdf.js (Mozilla, Apache-Lizenz 2.0).
- **HTML-Dateien importieren:** Datei-Menü › Import › „HTML-Datei …“ (Desktop-App: Ablage › Importieren), oder eine `.html`-Datei
  einfach öffnen – sie wird wie eingesetztes HTML in ein neues Dokument „Name.md“ umgewandelt (seit 1.3.9.11; vorher öffnete
  MiniMark sie als Quelltext). Bei einer gespeicherten Webseite zählt nur der Hauptinhalt; Menüs, Formularfelder und Skripte fallen
  weg. Bilder aus dem Netz bleiben verlinkt. Bilder neben der Datei bettet die Desktop-App ein; im Browser und in Fundus fehlen sie
  (Hinweis). Verbundene Tabellenzellen bleiben verbunden.
- **LaTeX-Dateien importieren:** Datei-Menü › Import › „LaTeX-Datei …“ (Desktop-App: Ablage › Importieren) – wandelt eine
  `.tex`-Datei in ein neues Dokument „Name.md“ um. Öffnet man eine `.tex`-Datei, zeigt MiniMark weiter ihren Quelltext (mit Farben).
  Übernommen werden Titel, Autor und Datum (Kopfbereich und Überschrift), Kapitel und Abschnitte als Überschriften, fett, kursiv,
  Schreibmaschinenschrift, Listen, Formeln (bleiben TeX, `align` usw. als abgesetzte Formel), Tabellen, Bilder mit Beschriftung,
  Fußnoten, Links, Zitate, Codeblöcke, Seitenumbrüche, Verweise auf Abschnitte (als Link), Literaturangaben, Umlaute und
  Akzente sowie einfache eigene Befehle (`\newcommand`, `\newenvironment`). Sätze aus `\newtheorem` und Gleichungen werden wie in
  LaTeX nummeriert (Theorem 1, (1)); Zeichnungen aus der `picture`-Umgebung werden als Bild eingebettet. Bilder neben der Datei bettet die Desktop-App ein; sonst bleibt ein Verweis.
  Eingebundene Dateien (`\input`, `.bib`) liest MiniMark nicht mit; Layout (Schriftgrößen, Abstände) fällt weg – der Hinweis nennt es.
- **Mit Vorlage importieren:** Datei-Menü › Import › „Mit Vorlage …“ (Desktop-App: Ablage › Importieren). Datei wählen (PDF,
  Word oder Markdown) und eine Vorlage (ein offener Tab oder eine Markdown-/Word-Datei). Beim nächsten Öffnen sind Datei (mit ihrem Stand in
  Klammern) und Vorlage des letzten Imports wieder eingestellt (nach „Abbrechen“ die vorherigen); aus dem KI-Fenster heraus ist
  „Danach mit der KI nachbearbeiten“ schon angehakt – MiniMark merkt sie sich als Kopie; ist die
  Datei inzwischen geändert, sie mit „Wählen …“ neu wählen. MiniMark importiert die Datei selbst –
  Inhalt, Tabellen und Bilder vollständig – und listet, was es aus der Vorlage übernimmt; jede Regel lässt sich abwählen:
  Seiteneinrichtung (Format, Rand, Schrift, Zeilenabstand), Logo, Farben und erste Seite von Kopf-/Fußzeile, Kopf-/Fußzeilentext
  (nur angehakt, wenn die Datei selbst keinen hat), der Rahmen gleichartiger Tabellen (farbige Kästen wie Notfallkästen, Tabellen
  mit Kopfzeile) und Farben derselben Rolle (Seitenhintergrund, Tabellenkopf, Tabellenzeilen, farbige Abschnitte, Schrift – mit
  Farbfeldern „vorher → nachher“). Auf Wunsch geht danach die KI **Kapitel für Kapitel** darüber, jeweils mit dem passenden
  Kapitel der Vorlage (Auftrag änderbar). Fortschritt wird angezeigt; „Abbrechen“ behält das Fertige. Verliert die KI in einem
  Kapitel Text oder Bilder, bleibt dort der Import stehen (die Meldung nennt die Kapitel). Ergebnis: ein neuer Tab.
- **Als Word-Dokument exportieren (`.docx`):** Datei-Menü › Export › „Als Word-Dokument exportieren …“ (Desktop-App: Menü
  Ablage › Exportieren › „Als Word-Dokument (.docx) …“). MiniMark fragt nach dem Speicherort; die `.md`-Datei bleibt unverändert.
  Übernommen wird der Inhalt so, wie er im Editor steht: Überschriften (als Word-Formatvorlagen „Überschrift 1–6“, also
  auch im Navigationsbereich von Word), fett/kursiv/unterstrichen/durchgestrichen, hoch-/tiefgestellt, Code, Hervorhebung,
  Schriftart, -größe und -farbe, Hinterlegungen, Ausrichtung und Einzüge, Abschnitte mit Hintergrund, Links (auch Sprünge
  innerhalb des Dokuments), Listen mit echter Word-Nummerierung, Aufgabenlisten mit anklickbaren Kästchen, Zitate und
  Hinweiskästen, Codeblöcke, Trennlinien, Tabellen (Rahmenart, Zell-/Zeilenfarben, Streifen, verbundene Zellen,
  Zeilennummern, Spaltenbreiten, Kopfzeile wiederholt sich auf jeder Seite), Bilder (in Originalbreite bzw. der
  eingestellten Breite, links/rechts umflossen; Textfelder und Tabellen auf einem Bild als Word-Textfelder über dem Bild), Fußnoten als echte Word-Fußnoten, Seitenumbrüche und Formeln als echte,
  in Word bearbeitbare Formeln (auch Chemie). Seitenformat und Rand werden mitgenommen.
  Das **Inhaltsverzeichnis** wird ein echtes Word-Verzeichnis (mit nummerierten Tabellen): die Seitenzahlen
  kommen aus der Seitenansicht von MiniMark gleich mit. Weichen sie in Word ab, z. B. nach Änderungen dort:
  Rechtsklick ins Verzeichnis › „Feld aktualisieren“ › „Nur Seitenzahlen aktualisieren“. Auch die **Seite** kommt mit:
  Kopf- und Fußzeilen wie in der Seitenansicht – fürs Dokument, die ersten Seiten, die Titelseite und
  je Seitenumbruch – mit {seite} und {seiten} als Word-Seitenzahlen und {heute} als Word-Datumsfeld; das Logo oben bzw.
  unten auf jeder Seite; Seitenhintergründe (als Farbfläche hinter dem Text, auch im Druck); die Titelseite senkrecht
  mittig mit eigener Kopf- und Fußzeile – was nach „Ab hier unten auf der Titelseite“ steht, kommt in Word in die
  Fußzeile der Titelseite und steht so am unteren Rand; „Erste Seite ohne Kopf- und Fußzeile“; Leerseiten mit ihrem
  Hinweis; „Auf linker Seite beginnen“ (Word fügt nötigenfalls eine leere Seite ein, ohne Hinweis); zweispaltige
  Abschnitte samt „Ab hier rechte Spalte“. Jeder Seitenumbruch wird dafür in Word ein Abschnittswechsel. Nicht ladbare Bilder (z. B. Internet-Bilder
  ohne Verbindung) erscheinen als Bildbeschreibung, ein Hinweis sagt das.
  Aufgabenlisten und Formeln (auch Pfeile mit Text darüber/darunter) kommen beim erneuten Import einer so exportierten
  Datei wieder als Aufgabenliste bzw. gleiche Formel zurück.
  Kontrollkästchen aus Word (Inhaltssteuerelement oder Formularfeld der Entwicklertools) am Zeilenanfang werden ebenfalls zur Aufgabenliste;
  mitten im Text erscheinen sie als ☐/☒ – ein Klick darauf hakt an bzw. ab (gilt für jedes ☐/☒ im Text).
- **Als HTML-Datei exportieren (`.html`):** Datei-Menü › Export › „Als HTML-Datei exportieren …“ (Desktop-App: Ablage ›
  Exportieren › „Als HTML-Datei (.html) …“). Eine einzige Datei mit allem darin – Gestaltung, Bilder (eingebettet), Formeln
  (als MathML, zeigt jeder aktuelle Browser) –, z. B. zum Verschicken per Mail oder für eine Webseite. Seitenangaben
  (Kopf-/Fußzeile, Seitenfarben, Leerseiten) gehören zu Seiten und fehlen hier; der Inhalt der Titelseite steht mittig am Anfang; das Inhaltsverzeichnis besteht
  aus Links ohne Seitenzahlen.
- **Als E-Book exportieren (`.epub`):** Datei-Menü › Export › „Als E-Book (EPUB) exportieren …“. EPUB 3 für Apple Bücher,
  Thorium, Calibre, Tolino usw. Es bekommt ein Titelbild mit dem Titel des Dokuments und am Ende eine leere Seite (Apple Books zeigt ein Buch mit nur einer Seite sonst leer an). Ein Bild mit Textfeldern und Formen wird mit ihnen zu einem einzigen Bild gezeichnet – so bleiben sie bei jeder Schrift- und Fenstergröße des Lesers an ihrer Stelle; ihr Text steht als Bildbeschreibung dabei. Das Buch wird an den Überschriften in Kapitel geteilt (bei mehreren Überschriften 1 an
  diesen, sonst an den Überschriften 2); das Inhaltsverzeichnis des Lesegeräts zeigt Kapitel und Unterkapitel. Bilder und
  Formeln kommen mit, Seitenangaben nicht (ein E-Book hat keine festen Seiten). Formeln zeigen nicht alle Lesegeräte an.
- **Speichern:** ⌘S, **Speichern unter:** ⇧⌘S. Nach dem Speichern beginnt der Rückgängig-Verlauf (⌘Z) von vorn.
- **Datei von einem anderen Programm geändert**: Über dem Dokument erscheint eine orange hinterlegte Leiste mit
  **Geänderte Datei laden** (der Tab bekommt die Fassung von der Platte) und **Meine Fassung behalten** (die Leiste
  verschwindet, der Tab gilt als ungesichert und überschreibt beim nächsten Speichern die Datei ohne weitere Frage).
  MiniMark lädt nie selbst neu. Gibt es im Tab ungesicherte Änderungen, sagt die Leiste, dass sie beim Laden verloren gehen.
  Betrifft es einen anderen Tab, trägt dieser ein ⚠, und die Leiste erscheint beim Wechsel dorthin. Die Desktop-App merkt
  die Änderung sofort, die Web-Version, sobald man ins Fenster zurückkehrt oder den Tab wechselt.
  Fällt die Änderung erst beim Speichern auf, fragt MiniMark im Dialog **Außerhalb geändert** nach und nennt beide Zeiten: wann
  die Datei geändert und wann sie hier geladen bzw. zuletzt gesichert wurde. **Überschreiben** speichert die eigene Fassung,
  **Abbrechen** schreibt nichts. Hat die Datei nur ein neueres Datum, aber denselben Inhalt, fragt MiniMark nicht.
- **Tab schließen:** ⌘W (Desktop-App) bzw. ⌥⌘W (Web-Version). Bei ungespeicherten
  Änderungen fragt MiniMark nach.
- **Geschlossenen Tab wieder öffnen:** ⇧⌘T (Desktop-App, Menü Ablage) bzw. ⌥⇧⌘T (Web-Version,
  Datei-Menü). Holt die zuletzt geschlossenen Tabs nacheinander zurück, mit dem Stand beim
  Schließen, an ihrem alten Platz. Die Liste gilt nur, bis MiniMark beendet wird.
- **Tab klonen** (Menü Ablage bzw. Datei-Menü oder Rechtsklick auf den Tab): öffnet den aktuellen Inhalt in einem neuen,
  ungespeicherten Tab „Name Kopie.md“ (weitere: „Kopie 2“ …). Relative Bilder und Links
  funktionieren darin weiter wie im Original.
- **Rechtsklick auf einen Tab** öffnet ein Menü mit *Tab klonen*, *Umbenennen*, *Öffnen …*, *Speichern* und *Speichern unter …*.
- **Umbenennen:** Der Name wird direkt im Tab bearbeitet (↩ übernimmt, Esc bricht ab; ohne Endung bleibt die bisherige –
  hatte auch der alte Name keine, kommt .md bzw. in der Textansicht .txt dazu).
  Der Tab löst sich dabei von seiner Datei und gilt als ungespeichert – wie ein neuer Tab: **Speichern** fragt nach dem
  Ort, die bisherige Datei bleibt unverändert. So lässt sich eine neue Fassung anlegen, ohne die alte zu überschreiben.
- **Vergleichen** (Menü Ablage bzw. Datei-Menü):
  - **Tabs vergleichen …** zeigt den aktuellen und einen zweiten Tab nebeneinander als
    Markdown-Text; **Mit gespeicherter Fassung vergleichen** zeigt, was sich seit dem letzten
    Speichern geändert hat (ausgegraut, solange die Datei nie gespeichert wurde). Oben lässt sich jede Seite umstellen (jeder Tab, bei gespeicherten
    Dateien auch die gespeicherte Fassung); ⇄ tauscht die Seiten.
  - Links steht der **Master** (Ausgangsstand), er bleibt unmarkiert; betroffene Zeilen sind dort
    nur leicht grau hinterlegt. Markiert wird, worin die rechte Seite abweicht: **grün** = rechts
    neu, **rot schraffierte Lücke** = hier fehlen Zeilen des Masters, **rote Marke** im Text = hier
    fehlen Wörter (Zeigen mit der Maus nennt sie). Ist rechts nur etwas weggefallen, ist die Zeile
    hellrot statt hellgrün. Gleiche Zeilen stehen nebeneinander.
  - ↩ bzw. ⇧↩ (oder die Pfeile oben) springt zum nächsten bzw. vorherigen Unterschied; oben steht,
    wie viele Änderungen und Zeilen es sind. **Nur Änderungen** faltet lange gleiche Strecken
    zusammen (Klick auf den grauen Balken blendet sie wieder ein).
  - Bilddaten (eingebettete Bilder) stehen als eingeklapptes Feld „▸ Bilddaten PNG · 154 KB“; ein Klick zeigt die Daten,
    ein zweiter klappt sie wieder ein. Dasselbe Bild auf beiden Seiten gilt als unverändert; mit **Nur Änderungen** werden
    solche Zeilen auch neben einer Änderung eingefaltet.
  - Beim Beenden zeigt der Editor die zuletzt betrachtete Zeile auf gleicher Höhe, mit der Schreibmarke dort: die
    angeklickte Zeile, sonst der aktuelle Unterschied, sonst die Zeile im oberen Drittel. Doppelklick auf eine Zeile
    springt direkt dorthin (wenn der aktive Tab eine der beiden Seiten ist).
  - Der Vergleich ändert nichts am Text. Esc, ✕, ein Tabwechsel oder ein Bearbeitungsbefehl
    beenden ihn.
- **Tab wechseln:** ⌘1 bis ⌘9 (Desktop-App, ⌘9 = letzter Tab) bzw. ⌃1 bis ⌃9 (Web-Version),
  ⌃⇥ und ⌃⇧⇥ (Desktop-App).
- **Sitzung:** Beim nächsten Start sind alle Tabs wieder da. Ungespeicherte Änderungen
  aus einer abgebrochenen Sitzung bietet MiniMark zum Wiederherstellen an. Ist eine Datei nicht mehr zu finden (verschoben,
  umbenannt, gelöscht), steht ihr Name im Tab **kursiv und rot**.
- **Drucken:** ⌘P oder der Drucker-Knopf.

## 4. Schreiben und Formatieren

**Absatzformat** (Auswahlfeld links, ⇧⌘N für Absatz/Standard wie in Word, ⌥⌘1 … ⌥⌘6 Überschrift, ⌥⌘7 Zitat, ⌥⌘8 Codeblock): Absatz, Überschrift 1–6, Zitat, Codeblock, Formel. Die Liste zeigt jedes
Format in seiner Schrift und seinem Aussehen; Pfeiltasten und ↩ wählen auch per Tastatur.

**Zeilenumbruch im Absatz:** ⇧↩. Gespeichert als zwei Leerzeichen am Zeilenende; jeder weitere Umbruch
direkt danach als `\` allein auf der Zeile (so bleiben auch mehrere Leerzeilen erhalten, GitHub zeigt sie
genauso), Umbrüche am Ende eines Absatzes als `<br>`.

**Textformate:**

| Knopf / Kürzel | Ergebnis in der Datei |
|---|---|
| Fett ⌘B | `**fett**` |
| Kursiv ⌘I | `*kursiv*` |
| Unterstrichen ⌘U | `<ins>…</ins>` |
| Durchgestrichen ⇧⌘X | `~~…~~` |
| Textmarker (gelb hinterlegt) | `==…==` – nicht auf GitHub; dort `<mark>…</mark>` (bleibt so erhalten) |
| Tiefgestellt ⌃⌘T, Hochgestellt ⌃⌘H (Windows/Linux: Strg+#, Strg+Umschalt++) | `<sub>…</sub>`, `<sup>…</sup>` (H₂O, m²) |
| Taste | `<kbd>…</kbd>` (z. B. ⌘C) |
| Code ⇧⌘K | `` `code` `` |

**Markdown direkt tippen:** `**text**`, `*text*`, `~~text~~`, `==text==` und `` `text` `` werden beim
Tippen des letzten Zeichens formatiert. `# ` bis `###### ` am Zeilenanfang ergibt eine
Überschrift, `- ` oder `1. ` eine Liste (auch `100. ` – die Liste beginnt dann bei 100), `[ ] ` eine Checkliste, `> ` ein Zitat. Eine
Web-Adresse wird nach dem Leerzeichen zum Link. ⌘Z direkt danach holt den getippten Text zurück (wie in Word).

**Autokorrektur** (wie Word; ein-/ausschalten im Menü der Rechtschreibprüfung in der Werkzeugleiste oder in den Einstellungen, ist sie ein, trägt das Symbol des Knopfs unten rechts einen kleinen orangen Funken; der Tooltip zeigt beide Zustände): Beim Tippen werden "…" und '…' zu den Anführungszeichen der Sprache des Absatzes, Abschnitts bzw. Dokuments (Deutsch „…“ ‚…‘, Englisch “…” ‘…’, Französisch « … », Italienisch/Spanisch «…»; ist das Dokument leer oder die Sprache nicht erkennbar, gilt die Sprache der Oberfläche; eine in der Rechtschreibprüfung fest gewählte Sprache hat Vorrang), ein Apostroph zu ’, ` - ` bzw. ` -- ` zwischen Wörtern zum Gedankenstrich –, `...` zu …, (c) (r) (tm) zu © ® ™ und 1/2, 1/4, 3/4 zu ½ ¼ ¾. ⌘Z direkt danach nimmt die Ersetzung zurück.

**Zeile und Spalte** in der Statusleiste: Die Zeile ist die Zeile in der Markdown-Datei (wie in der Textansicht). Die Spalte zählt in der normalen Ansicht wie am Bildschirm – ab Anfang der sichtbaren, umbrochenen Zeile; der Einzug eines Absatzes oder Blocks zählt mit (je Stufe so viele Zeichen wie die Tab-Breite). Der Strich vor einem um 4 Zeichen eingerückten Block steht also in Spalte 5. In der Textansicht zählen beide wie in der Datei.

**Erkannte Sprache:** Die Statusleiste unten zeigt neben Zeile und Spalte die Sprache an der Schreibmarke – die des Absatzes, bei kurzen Absätzen die des Abschnitts (von Überschrift zu Überschrift), sonst die des Dokuments. „(fest)“ heißt: in der Rechtschreibprüfung gewählt; „(Oberfläche)“: nicht erkannt, es gilt die Sprache der Oberfläche.

**Ein- und Ausrücken (⇥ / ⇧⇥) – eine Regel je Lage der Schreibmarke:**

| Schreibmarke | ⇥ / ⇧⇥ |
|---|---|
| vor einem Block (Codeblock, Tabelle, Bild, Formel, Trennlinie, Verzeichnis, Zitat, Hinweiskasten) | ganzer Block samt Inhalt eine Tab-Breite ein bzw. aus |
| am Anfang eines Absatzes oder einer Überschrift, oder Markierung über mehrere Zeilen | die Zeilen eine Tab-Breite ein bzw. aus (Erweitertes MD) |
| mitten im Text | Tabulatorzeichen (gespeichert als `&#9;`), wie in Word |
| in einem Listenpunkt | eine Ebene tiefer bzw. höher; ist der erste Punkt dabei, rückt die ganze Liste ein bzw. aus |
| im Codeblock mit Markierung | markierte Zeilen rasten auf den nächsten bzw. vorigen Tab-Stopp (bei 4: 2 → 4 → 8, 6 → 4 → 0); der Block bleibt stehen |
| im Codeblock ohne Markierung | ⇥ füllt bis zum nächsten Tab-Stopp auf, ⇧⇥ rückt die Zeile zum vorigen |
| in einer Tabellenzelle | nächste bzw. vorige Zelle |

Markierung über mehrere Blöcke (z. B. Absatz, Codeblock und Liste): jeder Block folgt seiner eigenen Regel – Listenpunkte wechseln die Ebene (erster Punkt dabei: ganze Liste), Absätze und Blöcke rücken als Ganzes eine Tab-Breite ein. **Objekte auswählen:** Klick links neben einen Block setzt die Schreibmarke davor; **⌘-Klick** (Windows/Linux: Strg-Klick) links oder rechts neben einen weiteren Block nimmt ihn zur Auswahl dazu (blauer Rahmen), ein zweiter ⌘-Klick nimmt ihn wieder heraus. Das geht gleich für alle Objekte – Codeblock, Tabelle, Zitat, Hinweiskasten, Formel, Bild, Inhaltsverzeichnis, Trennlinie, Umbruch –, auch für die ohne eigenen Griff. Esc oder ein Klick in den Text beendet die Auswahl; ⌫ löscht alle gewählten, ⌘C/⌘X kopiert bzw. schneidet sie aus.
**Knöpfe „Einzug vergrößern/verkleinern“** (und Format-Menü) folgen denselben Regeln wie ⇥/⇧⇥ – nur ohne Tabulatorzeichen mitten im Text: an der Schreibmarke vor einem Block rückt der Block, bei gewählten Objekten rücken alle, im Codeblock die Zeile der Schreibmarke bzw. die markierten Zeilen.
**Mehrere Objekte:** so gewählte Objekte, mit ⌘- bzw. ⇧-Klick gewählte Tabellen und Bilder, ein markiertes Objekt oder eine Markierung über mehrere Blöcke (z. B. ab der Schreibmarke vor einem Codeblock mit ⇧↓) – ⇥/⇧⇥ rückt alle gewählten Objekte ein bzw. aus, als ein Schritt für ⌘Z. Ganz markierte Codeblöcke und Zitate zeigen dabei einen Rahmen. Ausrücken endet bei 0; ⇥ springt nie aus dem Text heraus. ↩ in einer eingerückten Zeile (Absatz oder Code) behält den Einzug.
**Schreibmarke vor einem Block:** ↓ (bzw. → am Zeilenende) aus der Zeile darüber setzt sie links vor den Block (senkrechter Strich; ein dünner Rahmen zeigt, welcher Block sich mit ⇥ bewegt), erst das nächste ↓ geht hinein (erste Codezeile, erste Zelle); ↑ aus der ersten Zeile im Block führt wieder davor. Ein Klick links neben den Block setzt sie ebenfalls davor. Dort legt ↩ bzw. Tippen eine neue Zeile vor dem Block an.
**Schreibmarke hinter einem Block:** Genauso hält ↓ in der letzten Zeile eines Codeblocks, Zitats oder einer Tabelle (bzw. → am Ende) zuerst hinter dem Block; ↑ bzw. ← aus der Zeile darunter kommt ebenfalls erst dorthin, der nächste Schritt geht in die letzte Zeile. Ein Klick rechts neben einen Block (Tabelle, Bild, Formel, Trennlinie …) setzt die Schreibmarke dahinter. Steht der Strich vor oder hinter einem Block, ist der Block gewählt (Rahmen). Löschen wirkt wie bei einem Zeichen in Löschrichtung: **hinter** dem Block löscht ⌫ den Block, **vor** dem Block löscht Entf ihn (⌘Z holt ihn zurück). In die andere Richtung löscht ⌫ vor dem Block das Zeichen links davon und der Block rückt nach (eine leere Zeile davor fällt weg, steht davor ein Block, wird dieser gewählt); Entf hinter dem Block entsprechend das Zeichen rechts. ⌘C/⌘X kopieren bzw. schneiden ihn aus, ⇥/⇧⇥ rücken ihn ein bzw. aus, ↩ oder Tippen legt eine neue Zeile davor bzw. dahinter an.
**Objekte wählen – für alle gleich:** Jedes Objekt – Bild allein in der Zeile, umflossenes Bild, Bild und Formel im Text, Formel, Tabelle, Codeblock, Zitat/Hinweis, Trennlinie, Umbruch, Inhaltsverzeichnis – ist entweder nicht gewählt oder gewählt. Gewählt heißt: Rahmen und großer Strich links oder rechts; der Strich zeigt, wo Getipptes, ↩ und ⌘V landen. **Maus:** Ein Klick wählt überall, wo der Verschiebe-Zeiger ✥ erscheint (Strich auf der näheren Seite) – auf dem ganzen Objekt bzw. bei Tabelle, Codeblock und Zitat im schmalen Band rund um den Rahmen, an allen vier Seiten; innen bleibt der Textcursor. Ebenso der Klick in den Seitenrand daneben (Strich auf dieser Seite, beim umflossenen Bild auf seiner Seite), ✥ (Strich links), … und Rechtsklick (wählt und öffnet das Menü). Bei Tabellen liegen Spalten-/Zeilenmarkierung, „+“/„×“ und das Ziehen von Breite bzw. Höhe (letzte Spalte rechts, letzte Zeile unten) außerhalb dieses Bands. ⌘-Klick (Windows/Linux: Strg-Klick) bzw. ⇧-Klick wählt mehrere – ein schon gewähltes Objekt kommt dazu; mehrere haben Rahmen, aber keinen Strich. **Tastatur:** → aus der Zeile davor wählt sofort (Strich links), das nächste → setzt den Strich nach rechts, das nächste geht weiter (bei Tabelle, Code und Zitat dazwischen durch den Text); ← genau umgekehrt, ↓ wie →, ↑ wie ←. Bilder und Formeln im Text und umflossene Bilder genauso. Mehrere gewählt: ←/↑ wählt nur das erste (Strich links), →/↓ nur das letzte (Strich rechts). **Am Strich:** Tippen bzw. ↩ legt beim Objekt in eigener Zeile einen neuen Absatz auf dieser Seite an, beim Objekt im Text kommt der Text direkt daneben. ⌫ löscht das Objekt, wenn der Strich rechts steht, Entf, wenn er links steht – in die andere Richtung wirkt die Taste auf den Nachbarn (wie bei einem Zeichen). ⇥/⇧⇥ rückt das ganze Objekt ein bzw. aus (Objekt im Text: seinen Absatz), es bleibt gewählt und behält seine Größe. ⌘X schneidet aus (eine leer gewordene Einrückung verschwindet mit), ⌘V am Strich setzt rechts dahinter bzw. links davor ein – das Eingesetzte ist danach gewählt (Strich rechts), ein weiteres ⌘V setzt die nächste Kopie dahinter; es behält seinen eigenen Einzug, im Listenpunkt bleibt es im Punkt. ⌘Z nimmt jede dieser Aktionen ganz zurück, Auswahl und Strich wie vorher. **Mehrere gemeinsam seitwärts (Erweitertes MD):** Mehrere gewählte Objekte am ✥ bzw. am Objekt fassen und zuerst waagrecht ziehen – alle rücken um denselben Weg zur Seite und bleiben an ihrer Textstelle; die Gruppe rastet links, mittig, rechts und an der Ausgangsstelle ein (grüne Linie), Esc bricht ab. Zuerst senkrecht gezogen, wandern sie wie bisher als Block zwischen die Absätze. **Mit den Pfeiltasten verschieben (wie in Word):** Frei platzierte Objekte sowie Formen und Textfelder auf einem Bild rücken gewählt mit jeder Pfeiltaste um 1 mm, mit ⌘ (Windows/Linux: Strg) + Pfeiltaste um 0,1 mm – mehrere gewählte gemeinsam. Ein per Klick gewähltes, noch nicht frei platziertes Bild (allein in seiner Zeile), eine Tabelle, Formel usw. wird mit dem ersten Druck frei platziert. Pfeiltasten verschieben nur per Klick gewählte Objekte. Frei platzierte Objekte im Text springen mit ↑/↓ von Lücke zu Lücke zwischen den Absätzen und stehen danach auch im Text dort (wie beim Ziehen), Formen und Textfelder auf Bildern rücken auch senkrecht millimeterweise. Steht das Objekt bündig mit einem Rand, der Mitte oder einem anderen Objekt, zeigen die grünen Hilfslinien das an. Ein ⌘Z nimmt eine Folge solcher Tastendrücke ganz zurück, Esc setzt die Schreibmarke hinter das Objekt. Mit den Pfeiltasten erreichte Objekte (Strich daneben) behalten die Pfeiltasten für die Schreibmarke (wie oben).

**Ziehen am Objekt selbst:** Bild, Formel, Inhaltsverzeichnis, Trennlinie, Umbruch und HTML-Block lassen sich überall
anfassen – die Maus zeigt den Verschiebe-Zeiger, ein Klick wählt, Drücken und Bewegen zieht.
Codeblock, Tabelle, Zitat und Hinweiskasten fasst man am Rand an (Rahmen und ein schmaler Streifen innen, dort
erscheint der Verschiebe-Zeiger); innen bleibt der Textcursor und Ziehen markiert Text. Ein Klick auf den Rand wählt
(Strich auf der näheren Seite), ein Rechtsklick dort – oder auf einen Größen-Anfasser – wählt und öffnet das Menü des Objekts.

**Regeln beim Ziehen – für alle Objekte gleich**:
- **Wohin es kommt, bestimmt die Maus** – die blaue Linie bzw. Marke zeigt es; das gilt auch beim freien Platzieren.
- **Objekte in eigener Zeile** (Formel, Bild, Tabelle, Codeblock, Zitat, Hinweis, Verzeichnis, Trennlinie, Umbruch) landen
  als Block zwischen anderen Blöcken; mit Erweitertem MD lassen sich schmale außerdem seitwärts frei platzieren – auch mehrere
  gewählte gemeinsam; ⌥ beim Loslassen macht Kopien, die Originale bleiben stehen.
- **Objekte im Text** (Bild bzw. Formel mitten im Absatz) landen an der Textstelle unter der Maus. Auch die Formel im Text
  hat Rahmen, ✥ und … und lässt sich ziehen. Ein Bild im Text wird beim Ziehen nicht umflossen – dafür im
  Bildmenü „Bild links/rechts“ wählen.
- **⌘-Klick** wählt jedes Objekt dazu bzw. wieder heraus – am Rand, an ✥ oder am Objekt selbst.
- **Pfeiltasten:** ↓ hält vor einem Objekt (Strich davor), ↑ von unten dahinter. Der nächste Schritt geht bei Codeblock,
  Tabelle, Zitat und Hinweis hinein, bei allen anderen Objekten auf die andere Seite – erst dann geht es weiter.
- **⌥ beim Loslassen** kopiert immer – beim Verschieben wie beim freien Platzieren.
- **Mehrere** gewählte: nur Objekte im Text → an die Textstelle; sonst alle als Blöcke untereinander (Objekte im Text
  bekommen dabei einen eigenen Absatz).

**Mehrere wählen:** ⌘-Klick (⇧-Klick: Bereich) in den Rand, auf ✥, auf das Objekt selbst oder auf den Rand eines
Codeblocks, einer Tabelle oder eines Zitats nimmt es dazu bzw. wieder heraus – mit gedrückter Taste wird nichts gezogen. Die Wege lassen sich mischen: Ein Objekt,
das zuerst per Klick in den Rand (ohne Taste) gewählt wurde, bleibt beim ersten ⌘-Klick auf ein weiteres dabei. Kopieren, Ausschneiden und Ziehen nehmen mehrere Objekte immer in
der Reihenfolge des Dokuments mit – egal, in welcher Reihenfolge sie angeklickt wurden.

**Mehrere Objekte ziehen:** Sind mehrere Objekte per ⌘-Klick gewählt, zieht man eines davon (am Objekt, am Rand oder an ✥) –
alle wandern zusammen und in ihrer Reihenfolge an die neue Stelle (⌥ beim Loslassen: Kopie); danach sind sie weiter gewählt. Seitwärts gezogen ist das Objekt, das man mit der Maus fasst, der **Master**: Es rastet wie ein einzelnes Objekt (Textränder, Seitenmitte, Ausgangsstelle, linke/rechte Kante und Mitte des nächsten festen Objekts darüber, mit grüner Linie) und kann dafür die ganze Textbreite nutzen. Die anderen rücken um denselben Weg mit; erreicht eines den Textrand, bleibt es dort stehen.
Nur Bilder bzw. Inline-Formeln landen an der Textstelle unter der Maus, sonst kommen alle als Blöcke untereinander. Ein
Klick ohne Ziehen wählt nur dieses Objekt. ⌘Z nimmt das Verschieben in einem Schritt zurück – auch wenn danach noch der Anfasser (✥, …, Größen-Anfasser) den Fokus hat. Ein Codeblock ist dabei überall gleich breit: frei platziert, mittig oder rechts eingerastet und als ⌥-Kopie. Links eingerastet wird er wieder ein normaler Codeblock über die ganze Breite.

**Rahmen und Knöpfe – bei allen Objekten gleich** (Codeblock, Zitat, Hinweiskasten, Tabelle, Formel, Bild, Inhaltsverzeichnis, Trennlinie, Umbruch):
- **Maus darüber oder daneben:** dünner, abgerundeter Rahmen; links neben der oberen linken Ecke **✥** (verschieben),
  rechts neben der oberen rechten Ecke **…** (Menü des Objekts).
- **Gewählt** (Klick in den Rand, Klick auf ✥, Strich davor/dahinter, ⌘-Klick): kräftigerer Rahmen mit leichter blauer
  Hinterlegung; die Knöpfe bleiben am Objekt, auch wenn die Maus woanders ist (bei einem gewählten Objekt).
- **In einer Textmarkierung eingeschlossen:** derselbe Rahmen, Fläche in der Markierfarbe.
- **✥:** Klick wählt das Objekt (mit ⌘ bzw. ⇧ weitere dazu); Ziehen verschiebt es an eine andere Stelle (⌥ beim
  Loslassen: Kopie, Esc bricht ab). Bilder und Tabellen werden mit Erweitertem MD dabei frei platziert – wie beim
  Ziehen am Bild selbst; an eine andere Textstelle hängt man sie am Anker ⚓. Rechtsklick auf ✥ = Menü.
- **…:** dasselbe Menü wie der Rechtsklick auf das Objekt (Tabelle: Tabellenmenü, Formel: Bearbeiten, Verzeichnis:
  Aktualisieren, Codeblock: Sprache und Code kopieren, Bild: Alternativtext, Größe usw.; immer Ausschneiden, Kopieren, Löschen).
- Eine Tabelle ohne Linien zeigt beim Darüberfahren zusätzlich ihr Zellraster gestrichelt. Das Kennzeichen eines Bilds
  (eingebettet, verknüpft, Web) steht links unten am Bild. Inline-Formeln bekommen beim Darüberfahren einen feinen Rahmen.
**Zugehörigkeit zu Listenpunkten:** Absätze, Codeblöcke, Tabellen usw., die wirklich zu einem Listenpunkt gehören, zeigt eine feine senkrechte Linie links daneben. Fehlt die Linie, ist der Block nur eingerückt und gehört nicht zum Punkt darüber (die Nummerierung beginnt danach neu). Die Linie ist nur eine Anzeige und wird nicht gespeichert oder gedruckt.
**Bilder und Tabellen** behalten beim Einrücken ihre Größe: sie wandern nach rechts (wie in Word, notfalls in den rechten Rand), statt schmaler zu werden. Gespeichert wird nur der Einzug.
**Tab-Breite:** Dokumenteigenschaften › „Tabulator (Zeichen)“, Standard 4. Ein Tab-Schritt bei Absätzen und Blöcken ist so breit wie die Tab-Breite in Zeichen. Ist nichts eingetragen und sind die Codeblöcke durchgehend mit 2 (oder 3) Leerzeichen eingerückt, gilt diese Breite; der Word-Import trägt sie dann ein.

**Wie in Word** (Erweitertes MD): Ausrichtung ⌘L / ⌘E / ⌘R / ⌘J (links, zentriert, rechts, Blocksatz), Schrift größer ⇧⌘. bzw. kleiner ⇧⌘,, Formatierung entfernen ⌃Leertaste. **Format übertragen:** ⇧⌘C merkt sich das Zeichenformat an der Schreibmarke (fett, kursiv, Farbe, Schrift, Größe …), ⇧⌘V überträgt es auf die Markierung bzw. das Wort an der Schreibmarke; sind ganze Absätze markiert, auch Absatzformat und Ausrichtung.

**Listen:** Nummerierte Liste ⇧⌘7, Aufzählung ⇧⌘L (oder ⇧⌘8), Checkliste ⇧⌘9. ⇥ rückt ein, ⇧⇥ rückt aus. ⌫ am Anfang eines Listenpunkts entfernt zuerst nur das Aufzählungszeichen (bei der Checkliste nur das Kästchen dieses Punkts – die anderen Kästchen und Haken bleiben), ein zweites ⌫ hängt den Text an den vorigen Absatz (wie Word).

**Trennlinie:** ⇧⌘- oder `---` und ↩.

**Codeblock:** Über „+ Sprache“ wählst du die Programmiersprache (u. a. js, python, bash, php, sql). Der Code bekommt dann
Syntaxfarben. Oben rechts im Block steht die Sprache; das Kopier-Symbol links daneben (beim Darüberfahren) legt den ganzen Code in die Zwischenablage – auch in den Ansichten ohne Bearbeiten: Lesemodus (`view=1`, z. B. in Fundus), Seitenansicht und Standard-Markdown-Ansicht; ohne Maus ist es dort immer zu sehen. Ein über mehrere Seiten geteilter Block wird vollständig kopiert. Wird eine Zeile in einem Listenpunkt zum Codeblock, bleibt er im Punkt und beginnt an dessen Einrückung. Werden mehrere Listenpunkte zum Codeblock, kommt nur ihr Text hinein (eine Zeile je Punkt, ohne Nummern); der Block steht im Punkt darüber. Im Codeblock sind die Listen-Knöpfe ohne Wirkung. Schaltest du bei einem Unterpunkt die Nummerierung (bzw. Aufzählung) ab, wird er ein normaler Absatz im Oberpunkt an derselben Stelle – z. B. eine erklärende Zeile zwischen zwei Codeblöcken. Ein eingerückter Absatz, der zum Codeblock (oder Zitat …) wird, behält seinen Einzug.

**Mehrere Markierungen** (nur Markup-Ansicht): Mit gedrückter ⌘-Taste ziehen oder
doppelklicken fügt weitere Bereiche hinzu. Formatieren (auch Absatzformat und Zitat), Löschen
und Übersetzen wirken dann auf alle markierten Bereiche. Ein zweiter Klick auf denselben
Formatknopf schaltet das Format überall wieder aus.

**Objekte wie ein Zeichen:** Bilder, Formeln, Tabellen, Trennlinien, Seitenumbrüche und Verzeichnisse in eigener Zeile
behandelt MiniMark wie einen einzelnen Buchstaben, der allein in seiner Zeile steht.
- **Pfeiltasten:** → läuft vom Zeilenende zuerst links an das Objekt (die Schreibmarke blinkt dort), dann – bei Tabellen
  durch die Zellen – rechts daneben und weiter in die nächste Zeile; ← genauso rückwärts. ↓ und ↑ gehen Zeile für
  Zeile, in Tabellen von Zeile zu Zeile in derselben Spalte. So lässt sich das ganze Dokument mit den Pfeiltasten
  durchlaufen und mit ⇧ markieren.
- **Neben einem Objekt:** ↩ legt eine leere Zeile auf dieser Seite an (rechts: darunter, links: darüber), Tippen beginnt
  dort eine neue Zeile. ⌫ rechts bzw. Entf links markiert zuerst das Objekt, der zweite Druck löscht es. ⌫ am Anfang
  der Zeile unter einem Objekt entfernt eine leere Zeile bzw. springt hinter das Objekt. ⌘V setzt als neue Zeile ein.
- **Einfügen neben einem Objekt:** Steht der Strich an einem Objekt (auch nach einem Klick: linke Hälfte = links, rechte = rechts), kommt alles, was
  eingefügt wird, genau auf diese Seite – Trennlinie, Seitenumbruch, Abstand, Tabelle, Inhalts- und Bildverzeichnis als eigener Block, Fußnote, Emoji,
  Bild und Link in einer eigenen neuen Zeile. Sind mehrere Objekte mit ⌘-Klick gewählt, kommt es vor das zuletzt gewählte. Absatz- und Textformate
  (Überschrift, Listen, Zitat, Hinweis, Formatvorlage, Fett …) sind dort grau – sie gelten Text, nicht Objekten. Eine Trennlinie in einer
  Tabellenzelle oder einem Codeblock kommt wie ein Seitenumbruch direkt dahinter.
- **Klick:** Ein Klick wählt Bild bzw. Formel aus – mit Rahmen, eine vorherige Auswahl wird aufgehoben (⌘-Klick: mehrere; ⇧-Klick auf eine Inline-Formel markiert alles von der ausgewählten bis dorthin, Text eingeschlossen), ein Klick neben eine Formel in eigener Zeile setzt die Schreibmarke
  daneben. Doppelklick auf ein Bild: Alternativtext; auf eine Formel bzw. Rechtsklick › „Formel bearbeiten …“: Formel bearbeiten.
- **Markieren über Objekte hinweg:** Liegt ein Objekt (Bild, Formel, Tabelle, Trennlinie, Seitenumbruch, Abstand, Verzeichnis) ganz in der
  Markierung, bekommt es einen Rahmen in Markierungsfarbe – so sieht man, dass es beim Kopieren, Ausschneiden oder Löschen dabei ist.
- **Rechtsklick auf ein Objekt** (Bild, Formel, Tabelle, Trennlinie, Seitenumbruch, Verzeichnis): oben „… bearbeiten“, wo es
  etwas zu bearbeiten gibt, darunter immer Ausschneiden, Kopieren, Löschen für das Objekt als Ganzes, danach seine besonderen Einträge.
- **Verschieben:** Formeln in eigener Zeile und Trennlinien haben wie alle Objekte links oben den Knopf ✥ –
  Klick wählt aus (blauer Rahmen; mit ⌘ bzw. ⇧ mehrere; ⌘C/⌘X kopiert bzw. schneidet den ganzen Block aus, ⌘V setzt ihn ein), Rechtsklick zeigt das Menü des Objekts, Ziehen verschiebt (⌥ beim Loslassen: Kopie, Esc bricht ab).
- **Einsetzen** einer Tabelle oder Formel mitten in einen Absatz teilt ihn an der Schreibmarke. Kopieren aus einer Tabelle
  heraus nimmt die betroffenen Zeilen vollständig mit.
- **Neue Zeile zwischen Objekten:** Klick in den Rand rechts (bzw. links) neben das Objekt – die Schreibmarke steht daneben –, dann ↩.
- **Mit der Maus neben Abschnitten und Fußnoten:** Grenzt ein Abschnitt (z. B. zweispaltig) oder ein Fußnotentext direkt an ein Objekt,
  erscheint in der Fuge dazwischen eine blaue Linie mit „＋ Absatz“ (in der Mitte); ein Klick legt dort einen leeren Absatz an. Die Linie erscheint nur über dem Text (nicht über der Werkzeugleiste oder am Griff)
  und verschwindet beim Tippen; ein Rechtsklick darauf öffnet das Menü der Stelle darunter. Leer gelassene neue Zeilen kommen nicht in die Datei.

**Kopieren:** Leerzeichen am Anfang oder Ende der Markierung werden mitkopiert und beim Einsetzen mit eingefügt; ein Teil eines fetten oder kursiven Textes kommt mit seiner Gestaltung.

**Rückgängig/Wiederholen:** ⌘Z / ⇧⌘Z (Windows/Linux auch Strg+Y). Das gilt auch für
Änderungen, die MiniMark selbst vornimmt, etwa ein eingefügtes Verzeichnis oder
eingebettete Bilder. Der Verlauf bleibt beim Umschalten zwischen M↓ und T↓ erhalten – ⌘Z nimmt auch Änderungen
aus der jeweils anderen Ansicht zurück.

## 5. Links, Abschnitte und Anker

- **Link einfügen/bearbeiten:** ⌘K oder der Link-Knopf. Im Dialog stehen Linktext und
  Adresse. Tippst du `#`, schlägt MiniMark die Abschnitte des Dokuments vor. Ein leeres
  Adressfeld entfernt den Link.
- **Link öffnen:** ⌘-Klick. Web- und E-Mail-Adressen öffnen im Browser bzw. Mailprogramm,
  standardmäßig mit Rückfrage (abschaltbar in den Einstellungen). Beim Überfahren
  eines Links zeigt der Tooltip, wohin er führt.
- **Rechtsklick auf einen Link:** Menü mit **Link bearbeiten …** (derselbe Dialog wie ⌘K), **Link öffnen …** und
  **Link entfernen** (der Text bleibt). Ist das Wort unter dem Mauszeiger von der Rechtschreibprüfung angestrichen,
  erscheinen stattdessen die Korrekturvorschläge.
- **Links ohne Text** (`[](https://…)`, entstehen z. B. beim Umwandeln von Webseiten, wenn der Link um ein Bild lag):
  MiniMark zeigt sie als kleines Symbol in Linkfarbe: Weltkugel für Web- und E-Mail-Adressen, Kette für lokale
  Links und Abschnitte. Sie verhalten sich wie jeder Link (Tooltip, ⌘-Klick, Rechtsklick). Leerer Linktext im
  Bearbeiten-Dialog macht aus einem Link ein solches Symbol. Die Datei bleibt unverändert.
- **Abschnitts-Links** (`[Text](#abschnitt)`): Hinter dem Link steht ein oranges
  Kettensymbol. Ein Klick darauf springt zum Abschnitt, ebenso ⌘-Klick auf den Link. Die
  Anker entstehen wie auf GitHub aus der Überschrift. Ketten- und Weltkugelsymbole (Links, Überschriften, Anker) erscheinen nur am Bildschirm – nie beim Drucken, im PDF, in Word, HTML oder EPUB.
- **Überschriften:** Rechts an jeder Überschrift steht ein oranges Kettensymbol. Ein Klick
  darauf scrollt die Überschrift nach oben und kopiert den Link `#anker` in die
  Zwischenablage. Markierst du mit der Maus über das Symbol hinweg, springt nichts.
- **Eigene Anker:** `<a id="name"></a>` bzw. `<a name="name"></a>` erscheinen als kleines
  Kettensymbol und sind Ziel für `#name`-Links. Auf GitHub sind sie unsichtbar.
  Steht ein Anker direkt vor einem Bild oder Objekt, gehört er zu ihm: Das Kettensymbol steht rechts unten am Objekt, und beim Verschieben (frei, umflossen, an eine andere Stelle) wandert der Anker mit. Eine Kopie (⌥-Ziehen, Kopieren und Einsetzen) bekommt automatisch einen eigenen Anker. Ein vorhandenes Bildverzeichnis wird sofort nachgeführt, auch wenn Bilder dazukommen oder gelöscht werden; ein ⌘Z nimmt Kopie und Nachführen zusammen zurück.
- **Links kopieren:** Ein einzelner Link (auch ein Absatz, Listenpunkt oder eine Zelle nur mit einem Link) kommt als reiner Text als Adresse an, mit Formatierung als Link. In längerem Text stehen Adressen ohne `< >`, Links mit Namen als `[Name](Adresse)`. Beim Einsetzen in MiniMark bleibt der Link mit Namen erhalten.
- **Relative Links** (`docs/datei.md`, `../bild.pdf`, `/README.md#abschnitt`), nur
  Desktop-App:
  - `.md`-Dateien öffnen in einem Tab und springen gegebenenfalls zum Abschnitt.
  - Andere Dateien öffnen mit dem zugehörigen Programm, wenn es Dokumente, Bilder, Ton oder Film sind (z. B. PDF,
    Word, Excel, PowerPoint, Pages, Text, CSV, HTML, Bilder, MP3, MP4, ZIP) – ebenso Ordner. Alles andere – Programme,
    Skripte, Verknüpfungen wie `.webloc` oder `.terminal`, unbekannte Typen – wird nie gestartet, sondern nur im
    Ordner gezeigt.
  - Ein Pfad mit `/` am Anfang bezieht sich auf den Projektordner, also den Ordner mit
    `.git`.
- **Zurück/Vorwärts nach einem Sprung:**
  - Mac: ⌥⌘← und ⌥⌘→.
  - Windows/Linux: Alt+← und Alt+→.
  - Außerdem die Maustasten „zurück“/„vorwärts“ und die Knöpfe unten rechts im Textbereich:
    **‹** (zurück) und **›** (vor) erscheinen nach einem Sprung immer gemeinsam; der gerade nicht mögliche
    ist ausgegraut. Nach
    4 Sekunden werden sie fast durchsichtig; zeigst du mit der Maus darauf, erscheinen sie wieder voll.
  - Auch in der **Seitenansicht**: Nach einem Klick ins Inhaltsverzeichnis führen **‹** und **›** zur vorigen Stelle
    zurück bzw. wieder vor.

## 6. Bilder

### Der Bilddialog

Ein einziger Dialog für alles rund um Bilder: neu einfügen, Doppelklick auf das Kennzeichen links unten am Bild (siehe unten) und „Alle Bilder …“. Ein Doppelklick auf das Bild selbst öffnet nur das kleine Feld für den Alternativtext.
- **Grauer Kasten oben:** zeigt, was das Bild **jetzt** ist (Internet-Adresse, eingebettet, verknüpft – ggf.
  „Datei fehlt“) bzw. was gerade eingefügt wird.
- **Aktionen:**
  - **Ins Dokument einbetten** (hier kurz: Einbetten): Das Bild wird Teil der `.md`-Datei. Die Datei ist dann eigenständig, wird aber größer.
  - **Als Bilddatei neben der .md speichern** (hier kurz: Verknüpfen): Die Bilddatei liegt im **Lokalen Zielordner relativ zur .md-Datei** (vorbelegt `pics`), die
    `.md` enthält den relativen Pfad – so macht es GitHub. MiniMark legt die Datei dort an: kopiert, heruntergeladen
    oder aus den eingebetteten Daten geschrieben. Vorhandene Dateien werden nie überschrieben (dann `Name-2`). Eine
    gezogene Datei, die schon im Ordner der `.md` (oder darunter) liegt, wird direkt verknüpft.
  - **So lassen** (nur bei vorhandenen Bildern): ändert nur Beschreibung, Breite bzw. Verkleinern.
- **Verknüpfen** geht nur in der Desktop-App mit gespeicherter `.md`-Datei; sonst ist es ausgegraut und eine gelbe
  Warnung sagt warum.
- **Der blaue Knopf sagt, was passiert:** dasselbe wie die gewählte Aktion, bei „So lassen“ „Übernehmen“.
- **Vorgewählt:** bei vorhandenen Bildern „So lassen“, bei neuen Bildern „Einbetten“.
- **Felder erscheinen nur bei Bedarf:**
  - **Lokaler Zielordner** – bei „Verknüpfen“.
  - **Basis-Adresse zum Laden der Bilder** (z. B. `https://docs.github.com/`) – wenn ein verknüpftes Bild nicht neben
    der `.md` liegt (oder in der Web-Version, die keine lokalen Dateien lesen kann); darunter steht die daraus
    entstehende Download-Adresse.
  - **Beschreibung (Alt-Text)** und **Breite (Anzeige)** – bei einem vorhandenen Bild. Eckige Klammern sind im Alt-Text
    paarweise erlaubt. Breite in Pixeln oder Prozent, leer = Originalgröße; mit Breite wird das Bild als
    `<img … width>` gespeichert.
  - **Bilddatei verkleinern** – bei neuen Bildern („Einbetten“) und bei eingebetteten Bildern: unverändert,
    Textbreite (scharf auf Retina), 50 % oder eigene Breite in Pixeln. Die Datei wird dabei wirklich kleiner. Würde sie
    größer (typisch bei Bildschirmfotos mit wenigen Farben), bleibt sie unverändert und ein Hinweis erscheint.
- **Alle n Bilder einbetten / lokal verknüpfen** (unten links, bei „Einbetten“ bzw. „Verknüpfen“): wendet die Aktion
  sofort auf alle passenden Bilder an.

### Einfügen

Per Bild-Knopf, Ziehen aus Finder/Explorer oder aus dem Browser, oder Einsetzen aus der Zwischenablage – immer mit
dem Bilddialog (Einbetten oder Verknüpfen). Beim Ziehen holt sich MiniMark in den Vordergrund.
- **Bild aus dem Browser:** MiniMark lädt es herunter und fragt dann. Lässt es sich nicht laden (in der Web-Version
  erlauben das viele Seiten nicht), wird es mit seiner Internet-Adresse eingefügt und ein Hinweis erscheint.

### Bild auswählen

Ein Klick aufs Bild markiert es (blauer Rahmen), mit ⌘ kommen weitere Bilder dazu, mit ⇧ alle Bilder bis zu diesem (Rechtsklick: Einbetten,
Verknüpfen, Textumbruch, Rahmen für alle). **Rahmen** (Rechtsklick aufs Bild › Rahmen, in der Desktop-App auch Format › Bild › Rahmen): Stärke (Keine, 0,5 / 1 / 1,5 / 2 / 3 pt oder frei; im App-Menü „Kein Rahmen“), Linie (durchgehend, gestrichelt, gepunktet) und Farbe – wie der Bildrahmen in Word; gilt auch in Seitenansicht, PDF, HTML, E-Book und Word. **Bild ersetzen …** (Rechtsklick aufs Bild) setzt ein anderes Bild aus einer Datei an
dieselbe Stelle: es bleibt etwa gleich groß (gleiche Fläche), nur die Seitenverhältnisse passen sich an; eingebettet bleibt
eingebettet, ein verknüpftes Bild bekommt die neue Datei im selben Ordner (Desktop-App). Wie bei einer ausgewählten Tabelle fügt **↩** eine Leerzeile darüber
ein, **Entf/⌫** löscht das Bild, **Ausrichtung** setzt das ganze Bild links, mittig oder rechts, **Esc** hebt die
Auswahl auf.

**Größe ändern:** Am ausgewählten Bild sitzen dieselben Anfasser wie an einer Tabelle: vier Ecken und einer in der Mitte der rechten Kante (nur waagrecht ziehen). Ziehen ändert die Größe, das Seitenverhältnis bleibt;
ein Schild zeigt die Größe in Pixeln. Gespeichert wird die Breite wie bei „Breite (Anzeige)“ im Bilddialog.
Beim Ziehen an einer linken Ecke bleibt die rechte Kante stehen. Mit Erweitertem MD bleibt das Bild nach dem Loslassen
dort stehen (es wird frei platziert, wie beim Verschieben); ohne richtet es sich wieder nach seiner Ausrichtung (links, mittig, rechts).
Doppelklick auf einen Anfasser: wieder Originalgröße.

### Rechtsklick auf ein Bild

Wie in Word: Größe und Lage stellt man durch Ziehen ein, das Menü enthält den Rest:
**Alternativtext …** (kleines Feld direkt am Bild – auch per **Doppelklick** aufs Bild; ↩ übernimmt, Esc bzw. × oben
rechts bricht ab; ein Klick daneben tut nichts), Ausschneiden/Kopieren/Löschen, **Bild ersetzen …**, **Bild komprimieren …** (verkleinert eine
eingebettete Bilddatei auf die angezeigte Größe in doppelter Auflösung, damit sie auf Retina scharf bleibt; zeigt vorher
Größe und Datenmenge vorher → nachher; die Anzeige im Dokument bleibt gleich) und **Speichern als: Eingebettet | Verknüpft**
(ohne Dialog, mit dem zuletzt benutzten Zielordner, sonst `pics`, und der zuletzt benutzten Basis-Adresse; fehlt bei einem
Bild mit relativem Pfad die Basis-Adresse, öffnet sich der Bilddialog). Darunter die Arten des Textumbruchs. Was nicht
möglich ist (schon eingebettet, schon verknüpft, ungespeicherte Datei, nichts zu komprimieren), ist ausgegraut.

### Textfelder auf einem Bild

Zum Beschriften eines Bildes, z. B. einer Skizze oder eines Platzrunden-Plans. **Rechtsklick aufs Bild › Textfeld einfügen** (oder Bild anklicken und in der Werkzeugleiste „Einfügen“ den Textfeld-Knopf)
(auch im App-Menü Format › Bild) legt an der Klickstelle ein Textfeld an; der Platzhalter „Text“ ist markiert und wird
beim Tippen ersetzt. Möglich auf allen Bildern im Text – in eigener Zeile, frei platziert, umflossen oder mitten in einer
Textzeile; nur mit erweiterter Gestaltung. Ein Bild kann mehrere Textfelder tragen.

- **Wählen und Verschieben:** am Rand des Textfelds oder am Griff ✥ fassen und ziehen; ein Klick wählt es, „…“ öffnet sein Menü. Zwischen den Bildern folgt es der Maus; daneben losgelassen, landet es an der nächsten Stelle seines Bildes. Es bleibt auf seinem Bild und rastet an den Bildrändern, der
  Bildmitte und an den Kanten der anderen Textfelder (grüne Linien). Auf ein anderes Bild gezogen, gehört es danach zu
  diesem. ⌥ beim Loslassen: Kopie. Esc bricht ab. Mit ⌘-Klick
  gewählte Textfelder desselben Bildes ziehen sich gemeinsam.
- **Breite:** an den Anfassern ziehen (höchstens bis zum Bildrand). Ohne eigene Breite ist das Feld so breit wie sein Text.
- **Aussehen:** Rechtsklick ins Textfeld oder App-Menü Format › Textfeld, aufgebaut wie das Tabellen-Menü: Hintergrund
  (siehe „Farben“) und Rahmen (Stärke, Linienart und Farbe wie bei allen Objekten, siehe „Linien“). Auf
  dunklem Hintergrund wird die Schrift von selbst weiß. Ein neues Textfeld sieht aus wie das zuletzt gestaltete oder
  beschriebene: Hintergrund, Rahmen und Textformat an der Schreibmarke (Schrift, Größe, Farbe, Fett, Kursiv …). Das gilt je
  Tab; im neuen Tab ist das erste Feld durchsichtig, ohne Rahmen, mit normalem Text. Den Text im Feld (Schrift, Größe, Fett …) gestaltet man
  wie in Tabellen mit der Werkzeugleiste.
- **Ganze Felder gestalten:** Ein Textfeld oder eine Form anklicken (mehrere mit ⌘-Klick oder Rahmen
  ziehen) genügt – Schriftgröße (auch größer/kleiner), Schrift, Fett, Kursiv, Schriftfarbe, Hintergrund und „Formatierung
  entfernen“ in der Werkzeugleiste sowie Linie, Linienstärke und Füllung im Rechtsklick-Menü wirken auf alle gewählten Felder
  bzw. Formen, ohne den Text darin zu markieren. Bei Formen setzt die Schriftfarbe die Linienfarbe.
- **Überlappende Textfelder:** Das spätere liegt oben. Ein Klick auf ein teilweise verdecktes Feld holt es nach oben (zum
  Schreiben oder Fassen); „In den Hintergrund“ (Rechtsklick oder Format › Textfeld) legt es wieder unter die anderen. Das gilt
  auch für Tabellen auf einem Bild.
- **Kopieren:** ⌘C und ⌘V. Ziel ist das Bild, auf das du seit ⌘C (bzw. dem letzten ⌘V) zuletzt gezeigt hast – mit der Maus
  oder indem du das Dokument mit Mausrad bzw. Trackpad unter den Zeiger geschoben hast; die Kopie kommt dort an die Stelle des
  Zeigers, auch auf dem eigenen Bild. Was die App selbst blättert (⌘Z, Sprung zur Schreibmarke), ändert das Ziel nicht. Ohne neues
  Zeigen kommt jede weitere Kopie 20 Bildpunkte nach rechts unten versetzt neben die letzte bzw. das Original. Gleiches gilt für Tabellen auf Bildern.
  Mehrere gewählte Felder (⌘-Klick) behalten beim Einsetzen ihre Anordnung; ihre linke obere Ecke kommt an den Zeiger.
  Landet eine Kopie einmal falsch: Hilfe › Einsetz-Protokoll (⌘C/⌘V) zeigen – die Datei `einsetzen.log` beschreibt jeden Schritt.
- **Tabelle auf einem Bild:** ein Textfeld mit einer Tabelle darin. Rechtsklick aufs Bild › „Tabelle einfügen“ (auch
  Einfügen › Tabelle auf Bild), eine Tabelle ganz auf ein Bild ziehen (⌥: Kopie; nur zum Teil darüber, landet sie wie bisher
  daneben) oder eine Tabelle mit ⌘C kopieren, die Maus auf ein Bild bewegen und ⌘V. Die Tabellen-Werkzeuge wirken darin wie
  sonst; Seitenansicht, Druck und PDF zeigen sie auf dem Bild.
- **App-Menü:** Einfügen › Textfeld auf Bild (auf dem gewählten Bild) und Format › Textfeld (Einfügen und Aussehen).
- **Mit dem Bild:** Das Textfeld hängt an der Sprungmarke des Bildes (bekommt das Bild bei Bedarf automatisch). Es wandert
  mit dem Bild, wird mit ihm kopiert und mit ihm gelöscht – ein ⌘Z holt beides zurück.
- **In der Datei** steht es als Abschnitt direkt nach dem Bild: `<div data-textfeld="img-3 12.5 40">` (Sprungmarke, links
  und oben in % des Bildes), dann der Text und `</div>`. Andere Programme zeigen den Text unter dem Bild.
- Seitenansicht, Druck und PDF zeigen das Textfeld auf dem Bild. Der Word-Export legt es als Word-Textfeld über das Bild.

### Formen und Pfeile auf einem Bild

Zum Einzeichnen in ein Bild, z. B. ein Kreis um eine Stelle oder ein Pfeil darauf. **Rechtsklick aufs Bild › Form einfügen ›**
(Desktop-App: Einfügen › Form auf Bild; Werkzeugleiste „Einfügen“: Knopf mit dem Pfeil, nachdem ein Bild angeklickt ist): Rechteck, abgerundetes Rechteck, Ellipse, Dreieck, Linie, Pfeil, Doppelpfeil. Nur mit
Erweitertem MD. Formen gehören wie Textfelder fest zu ihrem Bild: sie wandern mit, werden mit dem Bild kopiert und gelöscht.

- **App-Menü** (Desktop-App): Format › Form – Form, Linie und Füllung der gewählten Form wie im Rechtsklick-Menü.
- **Bildgröße:** Wird ein Bild mit Textfeldern oder Formen größer oder kleiner gezogen, wachsen bzw. schrumpfen Schrift, Kastenbreite
  und Linien mit – schon beim Ziehen.
- **Farben:** Überall gleich – in den Menüs der Objekte, in der Werkzeugleiste und im App-Menü: „Keine“ bzw. „Automatisch“ (bei
  Tabellenlinien „Standard (grau)“), eine Reihe mit den zuletzt benutzten Farben (für alle Objekte gemeinsam) und **Farbe …**. Das
  öffnet MiniMarks Farbdialog mit den Farbfeldern für den Zweck – bei Hintergründen und Füllungen Zart, Kräftig (gut für den Druck) und
  Weiß bis Schwarz, bei Linien und Text die kräftigen Farben und Weiß bis Schwarz –, einer Eingabe für den Farbwert (z. B. `#1e88e5`), „Zuletzt benutzt“
  und dem Farbrad für den Farbwähler des Systems; bei Hintergründen und Füllungen stellt der Regler „Deckkraft“ die Durchsichtigkeit ein
  (auch für eine Farbe aus dem Systemwähler). ↩ oder OK übernimmt die angezeigte Farbe (auch unverändert), Esc oder Abbrechen
  ändert nichts; Doppelklick auf ein Farbfeld übernimmt sofort. Der Dialog beginnt mit der aktuellen Farbe samt Deckkraft; hat
  das Objekt keine, ist „Keine“ gewählt (bei Textfarbe „Automatisch“, bei Tabellenlinien „Standard (grau)“). Bei Tabellen-Hintergründen
  steht oben die Wahl Zelle/Zeile/Spalte/Tabelle/Streifen; vorgewählt ist, was gerade ausgewählt ist (ganze Zeilen oder Spalten über ihren Kopf, die ganze
  Tabelle, sonst die Zelle). Der Dialog erscheint neben dem Objekt (rechts, links, darunter oder darüber) im Dokumentbereich und verdeckt es nicht.
  Jede Farbe im Dialog ist sofort als Vorschau am Objekt zu sehen; OK übernimmt sie (ein ⌘Z-Schritt), Abbrechen stellt den alten Stand her. Bei mehreren getrennt markierten Stellen bekommen alle die Farbe.
- **Linien:** Textfeld-Rahmen, Formen-Linien, Bildrahmen und Tabellenlinien werden überall gleich eingestellt, in Punkt (pt):
  Stärke Keine · 0,5 · 1 · 1,5 · 2 · 3 pt, darunter ein Feld für eine freie Stärke (0,1 bis 5 pt, Komma oder Punkt; ↩ übernimmt;
  im App-Menü „Andere Stärke …“), Linienart durchgehend, gestrichelt oder gepunktet und die Farbe (siehe „Farben“). „Keine“ (durchgestrichenes Symbol)
  nimmt die Linie weg, die Farbe bleibt gemerkt und kommt mit der nächsten Stärke zurück. „Farbe …“ beginnt mit der aktuellen Farbe des Objekts. Ältere Werte
  (z. B. 1 px) zeigt das Feld umgerechnet in pt; neu Eingestelltes wird in pt gesichert, auch beim Word-Import.
- **Linienfarbe ohne Linie:** Bekommt ein Objekt ohne Linie bzw. Rahmen eine Linienfarbe oder Linienart, erhält es eine Linie von
  1 pt – bei einer Tabelle ohne Rahmen den Rahmen nur außen.
- **Zoom:** Ein Bild mit Textfeldern oder Formen behält beim Zoomen seine Größe – alles darauf bleibt, wie es ist; der Text
  darum herum wird größer bzw. kleiner.
- **Wählen und verschieben:** Klick auf die Form (bei Linien und Pfeilen auf die Linie selbst samt Pfeilspitze, bei Flächen ohne
  Füllung wie in Word auf den Rand – ihr Inneres lässt den Klick zu dem durch, was darunter liegt) wählt sie; ziehen verschiebt sie
  auf dem Bild, auch auf ein anderes Bild. ⌘C/⌘V, Entf, ⌘Z und „In den Hintergrund“ wie bei Textfeldern.
- **Größe:** Flächen haben Anfasser an den Ecken und Kanten (⇧ an einer Ecke: Quadrat bzw. Kreis). Linien und Pfeile haben
  einen Anfasser an jedem Ende; das andere Ende bleibt stehen (⇧: in 45°-Schritten).
- **Aussehen** (Rechtsklick auf die Form): **Form** wechselt die Art, **Linie** Stärke, Linienart und Farbe (siehe „Linien“),
  **Füllung** (siehe „Farben“); mit dem Regler „Deckkraft“ im Farbdialog bleibt das Bild darunter sichtbar. Auf ein anderes Bild
  kopiert oder gezogen, behält eine Form ihre Größe in Bildpunkten (ein Kreis bleibt ein Kreis). Die nächste neue Form in diesem Tab sieht genauso aus;
  die erste ist rot, 1 pt, ohne Füllung.
- Seitenansicht, Drucken, PDF und Word-Export zeigen die Formen an ihrer Stelle; in Word sind es echte Word-Formen. Andere
  Markdown-Programme zeigen sie nicht.

### Kennzeichen am Bild

Beim Überfahren zeigt ein kleines Schild links unten, wie das Bild eingebunden ist:

- Anker: eingebettet
- Kette: verknüpft (roter Rahmen, wenn die Datei fehlt)
- Globus: Internet-Adresse
- gestricheltes Quadrat: Platzhalter, angezeigt wird das verlinkte Bild

Das Schild aktualisiert sich sofort nach einer Änderung.

**Fehlende Bilddatei:** Das Bild bekommt einen rot gestrichelten Rahmen.

**Platzhalter aus gespeicherten Webseiten:** Beim Speichern einer Webseite als Markdown
steht an der Stelle eines Bildes oft nur ein graues Ersatzbild. Das echte Bild ist dann
der Link um das Bild herum.
- **Anzeige:** MiniMark zeigt solche Bilder mit dem verlinkten echten Bild an. Die Datei
  bleibt dabei unverändert. Das Schild am Bild zeigt ein gestricheltes Quadrat.
- **Reparieren:** per Doppelklick (Einbetten oder als Datei speichern) oder im Dialog
  „Alle verknüpften Bilder einbetten …“ mit der Option „Platzhalter durch das verlinkte
  Bild ersetzen“. Dabei wird das echte Bild geladen und eingebettet bzw. gespeichert, der
  Link um das Bild entfällt.
- **Beschädigte Verweise** (mit eingefügten `\[` `\]`, von sehr alten MiniMark-Versionen): Beim Öffnen bietet MiniMark
  an, sie zu reparieren; die Datei ändert sich erst beim Speichern.

**Bilder neu laden** (Desktop-App): ⇧⌘R bzw. Darstellung › Bilder neu laden holt alle
verknüpften Bilder frisch von der Festplatte. Schreibmarke und Scrollposition bleiben.

### Alle Bilder einbetten oder lokal verknüpfen

Menü Extras › „Alle verknüpften Bilder einbetten …“ (Web-Version: Datei-Menü) öffnet den Bilddialog für alle Bilder
des Dokuments, mit einer Übersicht (wie viele mit Internet-Adresse, verknüpft, fehlend, eingebettet):
- **Einbetten:** alle Bilder mit Internet-Adresse oder relativem Pfad werden eingebettet.
- **Verknüpfen** (Desktop-App, gespeicherte Datei): alle Bilder kommen als Dateien in den Zielordner – heruntergeladen,
  aus fehlenden Pfaden von der Basis-Adresse geladen oder aus eingebetteten Daten geschrieben. Bilder, die schon neben
  der `.md` liegen, bleiben unverändert.
- **Basis-Adresse** erscheint, wenn verknüpfte Dateien fehlen; `bild.png` und `/bild.png` werden beide angehängt.
- **Platzhalter durch das verlinkte Bild ersetzen** erscheint, wenn es Platzhalter gibt.

MiniMark merkt sich Basis-Adresse und Zielordner. ⌘Z macht alles in einem Schritt rückgängig; bereits gespeicherte
Dateien bleiben dabei liegen. Die Web-Version kann Bilder aus dem Internet nur laden, wenn der Server es erlaubt.

## 7. Tabellen

- **Einfügen:** Tabellen-Knopf › „Tabelle einfügen …“ und die Größe wählen. Die erste
  Zeile ist die Kopfzeile.
- **Tabellenmenü:** Zeilen und Spalten einfügen oder löschen, Tabelle löschen, **Tabelle → Text**: jede Tabellenzeile wird eine Textzeile, zwischen zwei Zellen steht
  genau ein Tabulator (wie in Word). Leere Zellen halten ihre Spalte frei – zwei Tabulatoren hintereinander –, am
  Zeilenende fallen sie weg. Mit Erweitertem MD bekommen die Zeilen einen gemeinsamen Tab-Abstand (breiteste
  Spalte plus etwas Luft), damit die Spalten bündig stehen; ohne gelten die normalen Tab-Stopps. ganz leere Zeilen entfallen; Fett, Links usw. in den Zellen bleiben. ⌘Z macht es rückgängig.
  **Text → Tabelle** (erscheint statt dessen, wenn außerhalb einer Tabelle Absätze oder Listenpunkte markiert sind; das Listenzeichen wird nicht Teil der Zelle): jede markierte Zeile wird
  eine Tabellenzeile, Tabulatoren trennen die Spalten; welche Spalte, ergibt sich aus der **Zahl der Tabulatoren** davor (zwei
  hintereinander = leere Zelle dazwischen, führende Tabulatoren = leere Zellen davor) – nicht aus der Lage auf dem Bildschirm. Die erste Zeile wird die Kopfzeile.
  So ergibt „Tabelle → Text“ und zurück wieder dieselbe Tabelle. Im Menü steht immer nur der Eintrag, der gerade geht: „Tabelle → Text“, wenn die Schreibmarke oder eine Markierung in einer Tabelle steht oder die Tabelle über ihren Griff gewählt ist; „Text → Tabelle“ nur bei markierten Absätzen außerhalb von Tabellen. Beide stehen auch im Rechtsklickmenü: „Tabelle → Text“ beim Rechtsklick in eine Tabelle (unter „Tabelle löschen“), „Text → Tabelle“ beim Rechtsklick auf markierten Text.
- **Ausrichtung der Spalte:** links, zentriert oder rechts, über den Ausrichtungs-Knopf.
- **Ganze Tabelle auswählen:** Mit der Maus über die Tabelle – links oben erscheint ✥ (vier Pfeile). Ein Klick
  darauf markiert die ganze Tabelle (blauer Rahmen). Dann:
  - **↩** fügt darüber eine Leerzeile ein; die Tabelle rückt nach unten und bleibt ausgewählt. So kommt man z. B.
    zwischen ein Bild und eine Tabelle, die direkt aufeinander folgen.
  - **Entf/⌫** löscht die Tabelle (⌘Z holt sie zurück).
  - **Ausrichtung** (links, zentriert, rechts) gilt für die ganze Tabelle statt für eine Spalte.
  - Pfeiltasten setzen die Schreibmarke davor bzw. in die erste Zelle, **Esc** hebt die Auswahl auf.
  - **Mehrere Tabellen:** mit gedrückter ⌘-Taste bei weiteren Tabellen ✥ anklicken (noch einmal: wieder abwählen); mit ⇧ werden alle Tabellen vom zuletzt
    angeklickten bis zu dieser ausgewählt (wie im Finder). Ein
    Rechtsklick in eine der ausgewählten Tabellen ändert Rahmen, Linie, Nummerierung, Volle Breite, Streifen, Enge Zeilen
    usw. für alle zugleich („Für 3 ausgewählte Tabellen“); Ausrichtung und Entf wirken ebenfalls auf alle.
  - Leere Zeilen mitten im Dokument bleiben als **Abstandszeilen** erhalten (in der Datei eine Zeile `<br>`; GitHub zeigt
    dort ebenfalls eine Leerzeile). Nur leere Zeilen ganz am Ende werden nicht gespeichert.
- **Randsymbole:** Mit der Maus am oberen Rand der Tabelle direkt an einer Spaltengrenze erscheint ein blaues **+**
  (Spalte dort einfügen), am linken Rand an einer Zeilengrenze dasselbe für Zeilen. Ein rotes **×** erscheint – für Zeilen und Spalten gleich –
  erst, wenn die Zeile bzw. Spalte markiert ist (Klick direkt links neben die Zeile bzw. über die Spalte): bei Zeilen ganz links außen neben der Zeile,
  bei Spalten im Streifen über der Tabelle rechts in der Spalte. Ein Klick weiter links in den Rand wählt immer die ganze Tabelle. Gehört die Zeile/Spalte zu einer Markierung, löscht das **×** alle
  markierten. Ein gestrichelter Rahmen zeigt, zu welcher Tabelle „+“ und „×“ gehören.
- **Ganze Zeilen und Spalten wie in Excel:** Klick links neben eine Zeile bzw. über eine Spalte (der Mauszeiger wird
  zum Pfeil) markiert sie ganz, mit ⇧ bis hierher dazu, mit ⌘ einzeln dazu oder wieder heraus. Dann: **⌘C** kopieren, **⌘X** ausschneiden, **Entf** oder das rote
  **×** am Rand löschen. **⌘V** mit markierten Zeilen/Spalten überschreibt sie (die Tabelle wird bei Bedarf länger),
  mit der Schreibmarke in einer Zelle kommen die kopierten Zeilen darunter bzw. die Spalten rechts daneben dazu,
  außerhalb einer Tabelle entsteht eine neue Tabelle. Kopierte Zeilen/Spalten lassen sich auch in Excel oder Numbers
  einfügen. Esc hebt die Markierung auf.
- **Breite und Höhe** (nur mit Erweitertem MD): Am rechten Rand einer Zelle die Spaltenbreite ziehen, am
  unteren Rand die Zeilenhöhe. Doppelklick auf den Rand stellt wieder „automatisch“ ein. Eine Tabelle mit eigener
  Breite oder Höhe wird als HTML-Tabelle gespeichert.
  - Beim Ziehen zeigen gestrichelte **Hilfslinien** die Spaltengrenzen der Tabelle darüber (gibt es keine, der darunter) – derselben Art, also im selben zweispaltigen Abschnitt bzw. außerhalb davon. In ihrer Nähe rastet die
    Spalte genau dort ein (die Linie wird kräftig); mit gedrückter ⌥-Taste ohne Einrasten.
  - Rechtsklick › **Spaltenbreiten wie die Tabelle davor** übernimmt alle Breiten der vorherigen Tabelle.
  - **Ganze Tabelle:** Die ausgewählte Tabelle hat dieselben Anfasser wie ein Bild, an denselben Stellen am Rahmen: vier Ecken und die Mitte der rechten Kante. Eine Ecke ändert
    alle Spalten und Zeilen im gleichen Verhältnis; die Ecke folgt der Maus (schmaler als der Inhalt geht nicht). An einer linken Ecke bleibt die rechte Kante stehen
    (mit Erweitertem MD wird die Tabelle dabei frei platziert, wie ein Bild). Mitte rechts oder ⇧: nur die Breite. Der übrige rechte Rand bleibt der Spaltentrenner der letzten Spalte. Doppelklick: wieder automatisch.
- **Rechtsklick in eine Zelle** zeigt wie in Word das Zellen-Menü: oben **Ausschneiden, Kopieren, Einsetzen** für den Text
  (ein Wort unter der Maus wird dabei markiert), darunter immer (auch im Standard-MD) **Einfügen ›** (Zeile darüber, Zeile darunter ⌘↩,
  Spalte links, Spalte rechts) und **Löschen ›** (Zeile, Spalte, Tabelle) – wie der Tabellen-Knopf der Werkzeugleiste – und ganz unten
  **Tabelle → Text**. Das Menü der ganzen Tabelle (Tabelle ausschneiden, kopieren, löschen …) kommt per Rechtsklick auf den Rand (✥) oder über „…“. Mit Erweitertem MD (siehe Kapitel 19) ist das übrige Menü in Untermenüs
  gegliedert (öffnen beim Darüberfahren): **Rahmen und Linien**, **Nummerierung**, **Darstellung** (volle Breite, abwechselnd hinterlegt,
  enge Zeilen, Text in leere Nachbarzellen, nicht über Seiten teilen), **Zellen und Spalten** (verbinden, Spaltenbreiten wie davor) und
  **Textumbruch** – Letzteres auch bei Bild, Formel, Codeblock, Zitat und Verzeichnis:
  - **Hintergrund …** – für Text, Zelle, Zeile, Spalte, Tabelle oder **Streifen** (Farbe der abwechselnd
    hinterlegten Zeilen).
  - **Rahmen**, **Linie** und **Nummerierung** stehen als Symbolreihen im Menü – ein Klick wählt, die aktuelle
    Einstellung ist blau umrandet. Fährt man mit der Maus über ein Symbol, steht dort, was es bedeutet.
  - **Rahmen** wie in Word: um jede Zelle (Standard), außen und um die Kopfzeile oder nur außen. Eine Tabelle
    ohne Rahmen steht bündig mit dem Text: ihr Text beginnt genau am linken Rand wie der Absatz darüber (auch im Word-Export).
  - **Stärke:** keine Linie (erstes Feld), 0,5 bis 3 pt oder ein eigener Wert. **Linie:** durchgezogen, gestrichelt oder
    gepunktet, darunter die Farbe: **Standard (grau)** oder **Farbe …**.
  - **Volle Breite:** Die Tabelle reicht über die ganze Textbreite.
  - **Zeilen abwechselnd hinterlegen:** jede zweite Zeile unter der Kopfzeile bekommt einen Hintergrund (grau oder die
    unter Hintergrund › Streifen gewählte Farbe). Die Kopfzeile färbst du über Hintergrund › Zeile.
  - **Nicht über Seiten teilen:** Passt die Tabelle nicht mehr auf die Seite, beginnt sie auf der nächsten (nur wenn
    sie auf eine Seite passt). Ohne diese Einstellung wird sie wie in Word geteilt.
  - **Enge Zeilen:** kaum Abstand in den Zellen, Text oben in der Zelle – für Checklisten.
  - **Nummernspalte** (Vermerk `nummernspalte` im Rahmen-Kommentar, z. B. beim Word-Import von nummerierten Kästen): die
    erste Spalte liegt eng an der Nummer, der Text beginnt gleich danach – wie Words hängender Einzug.
  - **Text in leere Nachbarzellen überlaufen lassen:** Ist die Zelle rechts daneben leer, reicht der Text darüber (z. B.
    eine lange Anweisung über beide Spalten). In der Zeile mit der Schreibmarke stehen alle Zellen normal da, damit man
    auch in die leeren hineinklicken kann. Andere Programme zeigen die leeren Zellen.
  - **Nummerierung** dieser Tabelle: **Ohne**, **1.** (nur die Tabellennummer, als „1.“ vor der Überschrift in der
    Kopfzeile, Zeilen ohne Nummer), **1.1 - 1.n** (Tabellen- und Zeilennummer) oder **1 - n** (nur Zeilen); bei „1.“ und „1.1 - 1.n“ zusätzlich **Tabellennummer hier neu bei
    1 beginnen**.
  - In der Datei stehen Rahmen, Linie, Breite und Streifen in einer unsichtbaren Zeile über der Tabelle, z. B.
    `<!-- rahmen: aussen-kopf, schwarz, volle-breite, streifen -->`. Andere Programme zeigen die Tabelle normal.
- **Lange Überschrift in der Kopfzeile:** Sind die Kopfzellen rechts daneben leer, läuft der Text in einer Zeile über
  sie hinweg, statt umzubrechen (wie bei Word). Die Trennlinien darunter werden dabei ausgeblendet. Gut für
  Abschnittstitel in Checklisten.
- **In der Zelle:**
  - ⇥ springt zur nächsten Zelle.
  - ↩ bzw. ⇧↩ beginnt eine neue Zeile innerhalb der Zelle (`<br>`), wie in Word.
  - ⇥ geht zur nächsten Zelle (in der letzten Zelle: neue Zeile), ↓ in der letzten Zeile hinter die Tabelle, ⌘↩ fügt eine Tabellenzeile darunter ein.
  - ⌘↩ (Windows/Linux: Strg+Enter) fügt unter der aktuellen Zeile eine neue Tabellenzeile ein.
- **Ohne Rahmen** (Rechtsklick › Rahmen und Linien › Stärke, erstes Feld „Keine Linie“): Steht sonst nichts in der Rahmen-Zeile, speichert
  MiniMark die unsichtbare Zeile `<!-- borderless -->` über der Tabelle; die Kopfzeile bleibt Kopfzeile. Nur MiniMark zeigt
  die Tabelle rahmenlos, andere Programme mit Rahmen.
- **Bilder in Zellen:** lassen sich wie jedes Bild an den Anfassern größer und kleiner ziehen – höchstens so weit, bis die
  Tabelle die Textbreite füllt. Die Breite wird mit der Tabelle gespeichert (auch als HTML-Tabelle).

## 8. Hinweisboxen, Fußnoten, Emojis

**Hinweisboxen** wie auf GitHub: Hinweis, Tipp, Wichtig, Warnung, Vorsicht, jeweils mit
eigenem Symbol. Du fügst sie über den Knopf oder Format › Hinweisbox ein – oder tippst `> [!NOTE]` (bzw.
`[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`): mit der schließenden Klammer wird daraus der Kasten. In der Datei
steht `> [!NOTE]`. MiniMark erkennt auch die Schreibweise `> \[!NOTE]` (so in GitHubs eigenen Hilfeseiten)
und lässt sie beim Speichern unverändert. Der Text des Kastens muss wie auf GitHub in der Zeile darunter stehen;
steht er in derselben Zeile (`> [!NOTE] Text`), macht MiniMark beim Öffnen trotzdem einen Kasten daraus und speichert
den Text dann in der Zeile darunter. **Art wechseln:** Rechtsklick auf den Kasten (innen oder am Rand) › **Hinweisart ›** –
dort lässt sich auch ein Zitat zur Hinweisbox machen oder die Hinweisbox wieder entfernen.

**Fußnoten:**
- **Einfügen** per Knopf (Gruppe Listen) oder Einfügen › Fußnote. Der Verweis
  kommt an die Schreibmarke, der Fußnotentext zu den übrigen Fußnoten. Steht die neue Fußnote vor bestehenden,
  werden alle in der Reihenfolge des Textes neu nummeriert (auch in der Datei) und die Fußnotentexte entsprechend sortiert.
  Das geschieht ebenso, wenn ein Verweis verschoben (Ausschneiden und Einsetzen) oder gelöscht wird; beim Öffnen einer Datei bleibt sie unverändert.
- **Anzeige:** Verweise erscheinen nummeriert. Beim Überfahren zeigt ein Tooltip den Text. Am Fußnotentext
  steht die Nummer als „[1]“ vor dem Text.
- **Springen:** Ein Klick auf den Verweis springt zum Fußnotentext und setzt die
  Schreibmarke hinein. Das Zeichen ↩ rechts am Fußnotentext führt zurück; im Druck und im PDF fehlt es.
- **Zeilenschaltung:** ↩ am Ende des Fußnotentextes verlässt die Fußnote und beginnt eine normale Zeile darunter;
  ↩ mitten im Text teilt den Fußnotentext in zwei Absätze.

**Emojis:**
- **Codes** wie `:tada:` oder `:+1:` werden als Emoji angezeigt (GitHub-Liste). In der
  Datei bleibt der Code stehen.
- **Emoji-Knopf:** Er öffnet eine Auswahl mit Suche (englische Begriffe) und Kategorien.
  Die Zeile „Zuletzt benutzt“ steht oben.
- **Tippen:** Ein getippter Code wird sofort zum Emoji.
- **GitHub-eigene Bild-Emojis** wie `:shipit:` oder `:octocat:` zeigt MiniMark nicht – sie bleiben als Code im Text (sie kämen als Bild von GitHubs Server).

**SVG-Symbole** im Text, etwa GitHub-Octicons, werden angezeigt. Das Original bleibt in
der Datei unverändert.

### Formeln

Formeln werden in der üblichen LaTeX-Schreibweise geschrieben – so, wie GitHub, Obsidian, Typora und VS Code sie verstehen:

- **Im Text:** `$v_y = 74\,\text{kt}$` – die Formel steht wie ein Wort in der Zeile. Kein Leerzeichen direkt innen am `$`
  und kein Buchstabe oder keine Ziffer direkt danach, sonst bleibt es Text (so bleibt „5 $ und 10 $“ normaler Text).
  Ein einzelnes `$` schreibt man als `\$`.
- **Als eigene Zeile:** `$$` … `$$` (auch über mehrere Zeilen) oder ein Codeblock mit der Sprache `math`.

**Eingeben:** `$…$` beim Tippen wird sofort zur Formel; `$$` (oder ```` ```math ````) in einem leeren Absatz und ↩ beginnt eine
Formel in eigener Zeile. Außerdem: Knopf **∑** in der Gruppe „Einfügen“ (im leeren Absatz eigene Zeile, sonst im Text),
Rechtsklick › „Formel einfügen …“ und das Absatzformat **„Formel“** – der Text der markierten Absätze wird zur Formel.

**Bearbeiten:** Doppelklick auf eine Formel (oder Rechtsklick › „Formel bearbeiten …“, bzw. ↩ bei ausgewählter Formel) öffnet ein Feld mit dem Formeltext, darunter läuft das Ergebnis beim Tippen mit. Ein einfacher Klick wählt die Formel aus. Ein Klick auf den linken oder rechten Rand einer Formel im Text setzt die Schreibmarke davor bzw. dahinter (der Mauszeiger wird dort zum Textcursor); die Pfeiltasten springen ebenfalls über Formeln hinweg.
↩ übernimmt, ⇧↩ beginnt eine neue Zeile, Esc bzw. × oben rechts bricht ab; leerer Text löscht die Formel. Mitgetippte `$` bzw. `$$` außen
herum werden weggelassen. „Im Text“ / „Eigene Zeile“ wechselt
die Art, „Als Text“ macht aus einer Formel wieder normalen Text.

Möglich sind u. a. Hoch-/Tiefstellung (`x^2`, `v_y`), Brüche (`\frac{a}{b}`), Wurzeln (`\sqrt{x}`), griechische Buchstaben
(`\alpha` … `\Omega`), Operatoren und Relationen (`\cdot`, `\times`, `\pm`, `\le`, `\approx`, `\to` …), Funktionen
(`\sin`, `\log` …), Summen und Integrale mit Grenzen, Klammern in passender Größe (`\left(` … `\right)`), Text (`\text{kt}`),
Akzente (`\vec{v}`, `\bar{x}`), Matrizen/Fallunterscheidungen (`\begin{pmatrix}`, `\begin{cases}`, `\begin{aligned}`),
Pfeile mit Beschriftung (`\xrightarrow{…}`), Kästen (`\boxed{…}`), Farben (`\color{red}{…}`) und **chemische Formeln**
(`\ce{H2O}`, `\ce{CH4 + 2O2 -> CO2 + 2H2O}`, Einheiten mit `\pu{1013 hPa}`). Gesetzt wird mit **KaTeX** – überall gleich,
im Editor, in der Seitenansicht und im Druck/PDF; die Datei enthält nur die Schreibweise mit `$`. Fehler erscheinen rot,
im Formelfeld steht unten, was nicht stimmt (z. B. fehlende `}`). Beim Übersetzen mit DeepL bleiben Formeln unverändert.

### Diagramme (Mermaid)

Ein Codeblock mit der Sprache `mermaid` wird als Diagramm gezeichnet – Ablaufdiagramme (`flowchart TB` / `LR`), Gruppen
(`subgraph`), Sequenz-, Zustands-, Klassen- und weitere Diagramme der Mermaid-Sprache. Ein Klick auf das Diagramm öffnet seinen
Text darüber zum Bearbeiten; verlässt die Schreibmarke den Text, wird neu gezeichnet. Ein fehlerhaftes Diagramm zeigt seinen
Fehler rot unter dem Text. In der Datei bleibt der Codeblock, wie GitHub, Obsidian und andere ihn lesen. Im dunklen Design
erscheint das Diagramm dunkel; Drucken, PDF, HTML und Word bekommen es als Bild in hellen Farben.

## 9. Inhalts- und Bildverzeichnis

**Inhaltsverzeichnis:**
- **Einfügen:** über Einfügen › Inhaltsverzeichnis, den Knopf in der Seitenleiste auf dem Reiter **Inhalt** oder den
  Verzeichnis-Knopf der Werkzeugleiste (Gruppe Einfügen, mit Menü: Inhaltsverzeichnis, Bildverzeichnis).
- **Inhalt:** Das Verzeichnis ist eine Liste mit Links zu allen Überschriften. Es steht
  zwischen `<!-- toc -->` und `<!-- /toc -->`.
- **Einzige H1:** Eine einzelne Überschrift 1 am Anfang gilt als Dokumenttitel und fehlt
  im Verzeichnis.

**Bildverzeichnis:**
- **Einfügen:** über Einfügen › Bildverzeichnis oder denselben Knopf
  auf dem Reiter **Bilder**.
- **Inhalt:** eine nummerierte Liste mit Links zu allen Bildern, zwischen
  `<!-- images -->` und `<!-- /images -->`.
  - Jeder Eintrag zeigt die Bildbeschreibung, sonst den Dateinamen.
  - MiniMark setzt vor jedes Bild einen unsichtbaren Anker `<a id="img-1"></a>`.
    Vorhandene Anker direkt vor einem Bild werden weiterverwendet.

**Für beide gilt:**
- **Kasten:** Das Verzeichnis erscheint als grauer Kasten. Ein Klick auf einen Eintrag
  springt dorthin.
- **Aktualisieren:** Rechtsklick auf das Verzeichnis (oder Klick auf … rechts oben) → **Aktualisieren**, oder erneut
  einfügen. Ein vorhandenes Verzeichnis wird ersetzt, nicht verdoppelt. Meist ist das nicht nötig: **Beide Verzeichnisse folgen
  dem Dokument von selbst** – nach jeder Änderung an Überschriften bzw. Bildern (Tippen, Kopieren, Einfügen, Löschen, Übersetzen,
  Tabellennummern, Einstellungen in „Seite einrichten“). Ein ⌘Z nimmt Änderung und Nachführen zusammen zurück. Im selben
  Menü (MiniMark-Dokumente): **Punktlinien zur Seitenzahl** und **Nummerierte Tabellen einschließen** ein- und ausschalten.
- **Verschieben:** an ✥ links oben ziehen (⌥ beim Loslassen: kopieren) – wie alle Objekte.

## 10. Seitenleiste „Inhalt“ und „Bilder“

Der Knopf links in der Tab-Zeile, ⌃⌘S (Windows/Linux Strg+Umschalt+O) oder Darstellung › Inhalt (Seitenleiste)
blendet die Seitenleiste ein und aus.

- **Breite:** am rechten Rand der Seitenleiste ziehen (180 Pixel bis halbe Fensterbreite; bei schmaler Leiste werden „Inhalt“ und „Bilder“ gekürzt, die Knöpfe bleiben sichtbar); Doppelklick auf den Rand =
  Standardbreite. MiniMark merkt sich die Breite.

- **Inhalt:**
  - zeigt alle Überschriften, ein Klick springt dorthin und hebt die Überschrift kurz mit einem
    Rahmen hervor (wie bei den Bildern; Markup-Ansicht orange, Textansicht blau).
  - Der aktuelle Abschnitt ist mit einem Balken markiert (Markup-Ansicht orange, Textansicht blau): der Abschnitt, in dem
    die Schreibmarke steht – ist sie gerade nicht zu sehen, der Abschnitt oben im Fenster.
  - **Einklappen:** Einträge mit Unterpunkten haben links einen kleinen Pfeil – ein Klick darauf klappt die Unterpunkte
    ein bzw. aus (ohne zu springen), ⌥-Klick klappt alle ein bzw. aus. Liegt der aktuelle Abschnitt in einem eingeklappten
    Teil, ist der Oberpunkt markiert. Der Zustand gilt je Tab, bis er geschlossen wird.
  - Bei jedem Sprung an eine Textstelle – Inhaltsverzeichnis im Text, Link auf eine Überschrift, Fußnote, Zurück/Vor,
    Eintrag in der Seitenleiste – klappt die offene Seitenleiste alle Oberpunkte bis zum Ziel auf und markiert es.
    Ein Klick auf das Kettensymbol einer Überschrift öffnet zusätzlich die Seitenleiste (Reiter „Inhalt“), falls sie zu ist.
- **Bilder:**
  - zeigt alle Bilder mit Vorschau, Beschreibung und Dateiname.
  - Ein Klick scrollt zum Bild und hebt es kurz mit einem orangen Rahmen und dem
    Einbindungs-Schild hervor. Ein Klick in den Text blendet den Rahmen aus.
  - Fehlende Bilder sind rot.
- Der Knopf oben in der Seitenleiste fügt je nach Reiter das Inhalts- oder das
  Bildverzeichnis ein.

## 11. Markup-Ansicht und Textansicht

⇧⌘E oder der Knopf **M↓/T↓** schaltet um. Jede Ansicht hat ihre Farbe – Markup orange, Text
blau. In dieser Farbe erscheinen auch der Umschaltknopf, der Pfeil an der aktuellen Zeile und der
Balken im Inhaltsverzeichnis:

- **Markup-Ansicht (M↓):** formatiert, wie das Dokument später aussieht.
- **Textansicht (T↓):** der reine Markdown-Text mit Syntaxfarben.

Schreibmarke und Markierung wandern beim Umschalten an die passende Stelle mit; die Zeile mit der
Schreibmarke bleibt dabei auf gleicher Höhe im Fenster.
Inhalts- und Bildverzeichnis, Suchen und Übersetzen funktionieren in beiden Ansichten.

**Rechtschreibprüfung:** Knopf **Aus/Auto/DE …** in der Gruppe „KI & Sprache“. Das Menü bietet
**Aus** (Standard), **Automatisch (nach Dokument)**, die installierten Sprachen und **Wörterbücher verwalten …**.
Mitgeliefert sind Deutsch, Englisch (USA/GB), Französisch, Spanisch und Italienisch. Die Einstellung gilt **je Tab**; neu geöffnete Tabs beginnen mit „Aus“.
„Automatisch“ erkennt die Sprache Absatz für Absatz und prüft jeden Absatz mit seiner eigenen Sprache
(beliebig viele Sprachen im Dokument; Text in anderen Schriften wie Japanisch bleibt ungeprüft); die Beschriftung des Knopfs zeigt den Stand. Unbekannte Wörter
werden in der Markup-Ansicht rot unterkringelt (nicht in Code, Links und Adressen), sofort im ganzen
Text. Ein Rechtsklick zeigt Vorschläge, **Zum Wörterbuch hinzufügen** sowie Ausschneiden/Kopieren/Einfügen.
Kommt das Wort mehrfach vor, steht neben jedem Vorschlag **Alle n**: ersetzt alle unterkringelten Vorkommen
auf einmal (am Satzanfang groß geschrieben, Formatierung bleibt; Code und Links bleiben unberührt; ein ⌘Z macht alles rückgängig).
**Ersetzen durch …** öffnet ein Eingabefeld für ein eigenes Wort: **Ersetzen** ändert nur diese Stelle, **Alle n ersetzen**
(bei mehreren Vorkommen) alle unterkringelten Vorkommen auf einmal.
MiniMark bringt eine eigene Prüfung mit (Hunspell und freie Wörterbücher) und verhält sich deshalb auf
Mac, Windows, Linux und im Browser gleich. Die Desktop-App hat die Wörterbücher (rund 6 MB) dabei; die
Web-Version lädt eine Sprache beim ersten Gebrauch vom Server und behält sie für unterwegs. Lizenzen
der Wörterbücher: `dict/LICENSES.txt`.

**Wörterbücher verwalten:** Unten im Menü der Rechtschreibprüfung. Die Liste zeigt alle rund 90 Sprachen
und Varianten (z. B. Niederländisch, Polnisch, Russisch, Hebräisch, Deutsch (Schweiz), Portugiesisch (Portugal))
mit Größe und Suchfeld. **Installieren** lädt ein Wörterbuch einmal vom MiniMark-Server – die Desktop-App legt
es in ihren Datenordner, die Web-Version in den Speicher des Browsers –, danach funktioniert es auch offline
und erscheint im Menü. **Entfernen** löscht es wieder; die mitgelieferten Sprachen lassen sich ausblenden und
mit „Installieren“ sofort zurückholen. Jede Datei wird beim Laden gegen eine Prüfsumme geprüft.
„Automatisch“ erkennt eine Sprache an ihrer Schrift und an häufigen Wörtern; Sprachen, bei denen das nicht
geht, sind in der Liste mit „nur feste Auswahl“ gekennzeichnet. Geprüft wird ein Wort nur mit Wörterbüchern
derselben Schrift (Kyrillisch, Griechisch, Hebräisch …).

**Tabs:** In der Textansicht fügt die Tab-Taste ein echtes Tab-Zeichen ein. Sind mehrere Zeilen
markiert, rückt Tab sie alle ein, ⇧Tab rückt aus (ein Tab oder bis zu 4 Leerzeichen). In der
Textansicht bleiben Tabs beim Speichern erhalten. Wird ein Dokument dagegen in der Markup-Ansicht
geändert, ersetzt MiniMark seine Tabs beim Speichern durch Leerzeichen.

## 12. Suchen und Ersetzen

- ⌘F sucht, ⌃H (wie Word; auch ⇧⌘H oder ⌥⌘F, Windows/Linux Strg+H) sucht und ersetzt. Die Schreibmarke steht danach im Suchfeld – gleich lostippen.
- **Zuletzt benutzte Begriffe:** Ein Klick ins Such- oder Ersetzen-Feld zeigt darunter die letzten 10 (der neueste oben),
  Tippen grenzt die Liste ein, ↓/↑ und ↩ oder Antippen übernehmen, × entfernt einen, Esc schließt die Liste. Gemerkt wird
  ein Begriff bei ↩, beim Ersetzen oder nach 3 Sekunden Ruhe mit Treffern (bis 30, für alle Tabs und auch in Fundus).
- Gesucht wird nur, was zu sehen ist: Text im zugeklappten Kopfbereich (Dokumenteigenschaften) oder in anderen verborgenen Teilen zählt nicht mit – klappt man ihn auf, zählt er. In großen Dokumenten sucht MiniMark erst nach einer kurzen Tipp-Pause, damit das Tippen flüssig bleibt.
- Jeder Tab hat seinen eigenen Suchbegriff: Suchleiste, Such- und Ersetzen-Text sowie die Optionen bleiben beim Tab, beim Zurückwechseln sind sie wieder da.
- ⌘G bzw. ↩ springt zum nächsten Treffer, ⇧⌘G bzw. ⇧↩ zum vorherigen.
- **Ersetzen** ersetzt den aktuellen Treffer (↩ im Ersetzen-Feld), **Alle ersetzen**
  alle Treffer (⌘↩).
- Optionen: **Groß/Klein beachten**, **Regulärer Ausdruck** und **Mit Formatierung**.
  Mit Formatierung sucht MiniMark im Markdown-Text einschließlich Zeichen wie `**`. Ohne
  diese Option wird nur der sichtbare Text ersetzt, Formatierungen bleiben erhalten.

## 13. Übersetzen mit DeepL

Trägst du in den Einstellungen einen DeepL-API-Key ein, erscheint der Übersetzen-Knopf.
Der Key wird nur auf diesem Gerät gespeichert.
- **Mit Markierung:** Der markierte Text wird an Ort und Stelle übersetzt, die
  Formatierung bleibt.
- **Ohne Markierung:** Der ganze Tab wird in einen neuen Tab übersetzt, zum Beispiel
  `todo_EN-US.md`. Kopf- und Fußzeilen (auch die der Titelseite und einzelner Seiten) und der Titel werden mit
  übersetzt; Platzhalter wie `{seite}` oder `{datum}` bleiben.
- **Anführungszeichen um Links:** Setzt DeepL ein Paar Anführungszeichen halb in, halb
  außerhalb eines Links (oder von Fett-/Kursivtext), zieht MiniMark beide nach außen:
  „[Titel](…)“ statt [„Titel](…)“.
- **Bessere Übersetzung:** MiniMark fordert bei DeepL die auf Qualität ausgelegte Übersetzung an (wo das Konto oder die
  Sprache sie nicht bietet, die normale).
- **Zusammenhang:** Unten im Übersetzen-Menü steht ein Feld „Zusammenhang“, z. B. „Checkliste für ein Leichtflugzeug,
  Luftfahrt-Fachsprache“. DeepL nutzt es als Hintergrund, übersetzt es aber nicht mit – hilft besonders bei kurzen
  Tabelleneinträgen. Bleibt für weitere Übersetzungen gespeichert.
- **Glossar mit Fachbegriffen …** (ebenfalls unten im Menü): je Sprachpaar eine Liste „Quelle = Ziel“, z. B.
  „Gashebel = Throttle“. MiniMark legt das Glossar bei DeepL an und verwendet es bei jeder Übersetzung in diese
  Zielsprache. Der Text muss dann in der gewählten Ausgangssprache sein.
- **Verbrauch:** Die Einstellungen zeigen, wie viele Zeichen du diesen Monat verbraucht
  hast.
- **Rechts-nach-links-Sprachen** (Arabisch, Hebräisch, Persisch …): Jeder Absatz richtet sich nach
  seinem ersten Buchstaben – arabischer Text steht rechtsbündig und läuft von rechts, ein deutscher
  Absatz daneben bleibt links. Überwiegt die Rechts-nach-links-Schrift im Dokument, läuft das ganze
  Dokument von rechts (Listenpunkte, Zitatbalken, Häkchen und Tabellen rechts, Zeilenpfeil rechts).
  Codeblöcke bleiben immer links. Die Datei selbst ändert sich dadurch nicht. Gilt für jeden Text,
  nicht nur für Übersetzungen.

## 14. KI-Assistent

Der KI-Assistent schlägt Änderungen am Text vor. Er arbeitet wahlweise mit einer **lokalen
KI** – LM Studio oder einem anderen KI-Server mit OpenAI-kompatibler Schnittstelle, z. B.
Ollama; der Text verlässt dann deinen Rechner bzw. dein eigenes Netz nicht – oder mit
einem **Cloud-Anbieter** wie Claude (Anthropic), ChatGPT (OpenAI), OpenRouter oder Mistral. Nichts wird ohne deine Zustimmung geändert.

**Einrichten** (Einstellungen › Übersetzen & KI): **„KI-Assistent“** wählt, welcher Anbieter gerade arbeitet
(oder „Aus“) – umschalten ohne etwas neu einzugeben. Wird das Umschalten abgebrochen (Rückfrage zum Freigeben,
Abbrechen beim Laden), bleibt der bisherige Anbieter. Rechtsklick auf den Knopf kopiert den Modellnamen. **„Anbieter verwalten …“** öffnet die **Liste** der Anbieter in
einem eigenen Fenster (Liste links, die Angaben des gewählten Eintrags rechts); jeder Eintrag hat Name, Schnittstelle, Adresse, API-Schlüssel und Modell. **„＋ Neu …“** legt einen Eintrag aus einer Vorlage an
(Adresse schon eingetragen): LM Studio, Ollama, Strata, Claude, ChatGPT, OpenRouter, Mistral oder „Eigener“.
**Duplizieren** kopiert einen Eintrag (z. B. derselbe Anbieter mit anderem Modell), **Löschen** entfernt ihn.
Doppelklick auf einen Eintrag macht ihn zum aktiven (Häkchen). Übernommen wird alles erst mit „Speichern“ in den Einstellungen.
**Umschalten** geht auch direkt im KI-Fenster (Knopf mit Anbieter und Modell unter dem Kopf) und in der Desktop-App
über **KI › Anbieter**; „Anbieter verwalten …“ öffnet dort die Liste, „OK“ speichert sofort.
Bittest du um Bilder oder Illustrationen, zeichnet die KI sie als SVG-Grafik direkt ins Dokument (Bilddateien kann sie
nicht liefern).
Unter jeder Antwort stehen **Dauer, Anzahl der Token und Tempo** (Token pro Sekunde, gemessen vom ersten bis zum letzten
Wort, ohne Laden und Einlesen). „≈“ heißt: Der Server nennt die Zahl nicht selbst, MiniMark hat sie gezählt.
Denkt ein **lokales Modell** vor der Antwort nach, läuft sein **Gedankengang** grau über der Antwort mit; sobald die
Antwort beginnt, klappt er zu „▸ Gedankengang (0:42)“ zusammen – ein Klick öffnet ihn wieder; „Kopieren“ in dieser Zeile legt ihn in die Zwischenablage. Die Denkzeit steht zusätzlich in der Zeile unter der Antwort („Denken 1:48“), neben Dauer, Token und Token/s.
Übernommen wird er nie.
- **Schnittstelle:** „Claude (Anthropic)“ oder „OpenAI-kompatibel“ – so sprechen LM Studio, Ollama, Strata,
  ChatGPT, OpenRouter, Mistral und praktisch alle anderen.
- **Adresse:** mit `/v1` am Ende, z. B. `http://localhost:1234/v1` (LM Studio), `http://localhost:11434/v1` (Ollama),
  `https://openrouter.ai/api/v1`. Fehlt ein Pfad, ergänzt MiniMark `/v1`. Ob ein Anbieter **lokal** (dieser Rechner
  oder eigenes Netz) oder in der **Cloud** ist, erkennt MiniMark an der Adresse: Einer lokalen KI wird weniger Text
  auf einmal geschickt, und MiniMark wartet länger auf das erste Wort.
- **LM Studio:** ein Modell laden und den Server starten (Developer › Start Server).
- **Modell:** Auswahlliste der Modelle, die der Server anbietet – MiniMark fragt sie beim Öffnen der Einstellungen
  und nach Änderung der Adresse oder des Schlüssels ab (auch „Verbindung testen“ füllt sie). „(das im Server
  geladene Modell)“ bzw. „(Standard des Servers)“ überlässt die Wahl dem Server.
- **API-Schlüssel:** bei Cloud-Anbietern nötig, bei einer lokalen KI nur, wenn der Server einen Token verlangt
  (LM Studio: Developer › Server Settings). Schlüssel werden nur auf diesem Gerät gespeichert.
- **Cloud:** Der bearbeitete Text geht an den Anbieter, jede Anfrage kostet eine Kleinigkeit. Claude-Modelle:
  Haiku 4.5 (schnell, günstig), Sonnet 5 (Standard), Opus 5.5 (am stärksten). PDF-Anhänge gehen an Claude, ChatGPT
  und OpenRouter als Dokument, an alle anderen als Text.
- **Web-Version:** Eine lokale KI muss auf demselben Rechner laufen und „CORS“ erlauben (LM Studio:
  Developer › Server Settings › Enable CORS). Der Browser fragt eventuell, ob die Seite auf
  lokale Geräte zugreifen darf (Chrome: „Lokales Netzwerk“ – zulassen; geändert wird das über das Symbol links neben
  der Adresse › Website-Einstellungen). Mit API-Token muss der Server zusätzlich die Vorab-Anfrage des Browsers
  beantworten; tut er das nicht, sagt „Verbindung testen“ das ausdrücklich – dann den Token im Server abschalten oder
  die Desktop-App nutzen. Ob ein Cloud-Anbieter in der Web-Version geht, entscheidet der Anbieter (Zugriff direkt aus
  dem Browser); „Verbindung testen“ zeigt es. Die Desktop-App kennt diese Sperren nicht und erreicht auch einen
  KI-Rechner im eigenen Netz.
- **Automatisch starten und laden** (Desktop-App, lokale Anbieter; im Fenster „KI-Anbieter“ ein aufklappbarer Bereich unter dem
  Modell – die Zeile sagt, ob dort etwas eingerichtet ist): Vor der ersten Anfrage einer Sitzung prüft MiniMark,
  ob der Server antwortet. Wenn nicht, startet es die unter **„App starten“** eingetragene App (Name der App, z. B.
  `Strata`; nur auf dem Mac) und wartet bis zu 2 Minuten. Dann prüft es, ob das Modell bereit ist; wenn nicht, schickt es
  den Aufruf **„Modell laden“** (Adresse für POST und **Inhalt (JSON)** – bei Strata in der Vorlage schon eingetragen; `{model}` darin steht für
  das Modell des Eintrags, so lädt ein duplizierter Eintrag mit anderem Modell eben dieses) und
  wartet, bis das Modell bereit ist. Das KI-Fenster zeigt dabei „… wird gestartet“ bzw. „Modell wird geladen …“ mit der
  verstrichenen Zeit; Abbrechen beendet das Warten. **„Bereit-Prüfung“**: Adresse, die der Server beim Laden abfragen
  lässt (GET), und der Text, an dem „fertig“ zu erkennen ist – meldet sie einen Fortschritt, zeigt MiniMark ihn in %.
  Leer: MiniMark prüft mit einer winzigen Probe-Anfrage an das Modell. MiniMark führt dabei nie Befehlszeilen aus – es
  startet nur eine App über ihren Namen und schickt Anfragen an die eingetragenen Adressen.
- **Beim Umschalten** auf einen lokalen Anbieter bereitet MiniMark ihn sofort vor (freigeben, starten, laden) – nicht erst
  bei der ersten Anfrage. Was gerade passiert, zeigt ein farbiger **Statuskasten** oben unter der Anbieter-Auswahl: Anbieter, Schritt
  („„gemma-…“ wird geladen … 0:42“), bei Bedarf ein Fortschrittsbalken und **Abbrechen**. Er erscheint nur beim Starten und
  Laden; während eine Anfrage läuft, zeigen das die Punkte, der Gedankengang und die Zeile unten in der Antwortblase („denkt nach …“). Der Anbieter-Knopf zeigt das tatsächlich geladene Modell.
- **Nur eine lokale KI im Speicher:** Bevor MiniMark eine App startet oder ein Modell lädt, entlädt es jedes andere
  lokale Modell – auch im selben Programm (z. B. Einträge „Flint“ und „Qwen“ im selben LM Studio, zwei Strata-Modelle) und
  auch von Hand geladene. Ausnahme: Einträge mit dem Häkchen **„Im Speicher behalten“** (z. B. ein kleines Modell) bleiben
  geladen. Dazu fragt es die lokalen Anbieter der Liste ab. Hat LM Studio noch ein Modell geladen oder läuft z. B. Strata, fragt MiniMark: **„Freigeben und
  laden“** (LM Studio entlädt seine Modelle; andere über **„Modell entladen“** – Adresse für POST und Inhalt; `{id}` in der
  Adresse steht für die geladene Instanz, z. B. bei Strata `…/api/native/instances/{id}/unload` – oder, wenn das fehlt,
  wird ihre App beendet), **„Trotzdem laden“** oder **„Abbrechen“**. Mit „Nicht mehr fragen, immer
  freigeben“ bzw. dem Häkchen im Fenster „KI-Anbieter“ geschieht das ohne Nachfrage. Zwei große Modelle zugleich
  können den Arbeitsspeicher sprengen (der Mac reagiert dann kaum noch).

**Öffnen:** KI-Knopf (Funkeln) in der Werkzeugleiste, der Knopf ganz rechts in der Tab-Zeile, ⌥⌘J oder in
der Desktop-App Menü **KI › KI-Assistent ein-/ausblenden**. Der Assistent erscheint als **Seitenleiste rechts**
neben dem Text; das Inhaltsverzeichnis links kann gleichzeitig offen sein. ⌥⌘J setzt die Schreibmarke ins
Eingabefeld; steht sie schon dort, blendet ⌥⌘J die Leiste wieder aus. Esc im Eingabefeld führt zurück ins
Dokument. Die **Breite** ziehst du am linken Rand der Leiste (Doppelklick = Standardbreite); MiniMark merkt
sich Breite und ob die Leiste offen ist.

**Ein Chat je Tab:** Jeder Tab hat seinen eigenen Chat – oben steht, zu welchem Dokument er gehört. Beim
Tabwechsel wechselt der Chat mit; eine Antwort wird immer in ihr eigenes Dokument übernommen. **„Neuer Chat“** (neben dem
Anbieter) verwirft nach einer Rückfrage den Verlauf dieses Tabs – die KI kennt danach keine früheren Fragen und Antworten mehr. Chats werden nicht gespeichert; mit dem Tab oder beim Beenden
sind sie weg.

**Bezug und Ergebnis – der Chip:** Über dem Eingabefeld steht ein kleiner gelber **Chip**. Er beantwortet zwei Fragen:
**Worauf?** und **Was passiert mit dem Ergebnis?**, z. B. „Ganzes Dokument → Text ändern“ oder „Markierung · 1 Tabelle →
Antwort“. Er folgt laufend deiner Markierung und deinem Auftrag – schon beim Tippen; entschieden wird erst beim Senden.
Steht die Schreibmarke im Eingabefeld (oder zeigst du auf den Chip), ist die betroffene Stelle im Dokument gelb markiert,
gewählte Objekte sind umrandet.

**Worauf?** – MiniMark wählt von selbst, ein Klick auf den Chip stellt um:
- **Markierung** – der markierte Text bzw. die per Klick gewählten Objekte (Bild, Tabelle, Textfeld, Form …; mit ⌘-Klick
  mehrere). Ein Objekt, an das die Schreibmarke nur mit den Pfeiltasten gelaufen ist, zählt nicht.
- **Ganzes Dokument** – immer, wenn nichts markiert ist. Die Dokumenteigenschaften (Kopfbereich) gehen nicht mit und bleiben
  unverändert – außer Kopf- und Fußzeilen und Titel: Die bekommt die KI als eigenen Block und bearbeitet sie mit (z. B. beim
  Übersetzen); eingebettete Bilder schickt MiniMark nur als Platzhalter und setzt sie in der Antwort wieder ein.
- **Schreibmarke (Text davor und danach)** – für Schreib-Tasten wie „Weiterschreiben“; die Antwort wird dort eingefügt.
- **Ohne Bezug** – nur dein Auftrag.
- **Anhänge** – sind Dateien angehängt und ist nichts markiert, geht es um die Anhänge (siehe unten).
- **Nachfrage zum bisherigen Bezug** – nach dem Senden steht der Chip darauf: Nachfragen wie „noch kürzer“ beziehen sich
  auf den Verlauf, der Text wird nicht noch einmal geschickt. Markierst du etwas Neues (Text oder per Klick gewählte Objekte),
  wechselt der Chip von selbst; ein Klick in den Text allein ändert ihn nicht. Zurück aufs ganze Dokument: im Chip wählen.

Eine Wahl im Chip und die Nachfrage bleiben, bis du selbst etwas Neues markierst (Maus bzw. Finger, ⇧ + Tasten, ⌘A bzw.
„Alles auswählen“, ⇥ zu einem Objekt) oder eine Taste drückst – Tabwechsel, ⌘Z, Kopieren, der Verlauf oder ein bloßer Klick
in den Text ändern sie nicht.

**Was passiert mit dem Ergebnis?** – bei Markierung und ganzem Dokument:
- **Antwort** – unten im Chat, das Dokument bleibt unverändert (Fragen, „Erkläre …“, „Fasse zusammen“, Taste Zusammenfassung …).
- **Text ändern** – nur die Wörter, der Aufbau bleibt sicher (siehe „Nur Text“ unten; „Übersetze …“, „Korrigiere …“,
  Tasten Rechtschreibung, Kürzen …).
- **Aufbau ändern** – z. B. sortieren, in eine Tabelle umwandeln.
- **Automatisch** – MiniMark entscheidet nach der Taste bzw. den Wörtern des Auftrags. Ist es nicht klar (z. B. „Sortiere …“,
  „Mach das schöner“), zeigt der Chip „→ ?“, und beim Senden kommt eine Frage: **Nur Text** · **Auch Aufbau** · **Als Antwort**.

**Während die KI arbeitet**, steht im Chip „Läuft: …“ mit Bezug und Ergebnis dieser Anfrage; Eingabefeld, Tasten, Chip,
Anbieterwahl, Anhängen und „Neuer Chat“ sind gesperrt – nur der Stopp-Knopf geht. Im Dokument kannst du weiterarbeiten;
Klicks dort ändern an der laufenden Anfrage nichts.
- **Anderes Dokument einbeziehen ▸** – andere offene Tabs abhaken; ihr Inhalt geht als
  Hintergrundinformation mit (z. B. „Markierung · 318 Zeichen + 1 Dokument“). Übernommen wird trotzdem nur
  in den eigenen Tab.

**Die Tasten** oben in der Leiste – 20 Plätze in zwei Gruppen: ⌘1 … ⌘0 und ⇧⌘1 … ⇧⌘0 (Windows/Linux Strg bzw.
Strg+Umschalt):
- Ein Klick oder das Kürzel legt den Auftrag der Taste ins Eingabefeld – du kannst ihn ändern und schickst ihn
  mit ↩ ab. **⌥-Klick bzw. ⌥ zusätzlich zum Kürzel (z. B. ⌥⌘2) schickt sofort.** Die Kürzel gelten nur, solange
  die Schreibmarke im Eingabefeld der Leiste steht; sonst wechseln ⌘1 … ⌘9 wie gewohnt die Tabs.
- Ab Werk sind die zehn Plätze ⌘1 … ⌘0 belegt und sichtbar, die zehn Plätze ⇧⌘1 … ⇧⌘0 frei und ausgeblendet.
- **Alle 20 Tasten im Überblick:** Rechtsklick auf den Stift oben in der Leiste. Die Liste zeigt jede Taste mit
  Kürzel; ✓ = sichtbar, grau = ausgeblendet. Ein Klick öffnet den Tasten-Dialog für diese Taste – zum Einblenden
  dort **In der KI-Leiste zeigen** ankreuzen und **Speichern**.
- **Einklappen:** Der Pfeil vor „Tasten (n)“ über den Tasten klappt sie ein und aus, wie die Einträge der Gliederung.
  Die Kürzel gehen auch eingeklappt; MiniMark merkt sich den Zustand.
- **Ausblenden:** Rechtsklick auf eine Taste › **Ausblenden**, oder im Tasten-Dialog das Häkchen **In der KI-Leiste
  zeigen** abwählen. Die Belegung bleibt erhalten; ausgeblendete Tasten reagieren nicht auf ihr Kürzel.
- Ab Werk: 1 Umformulieren, 2 Kürzen, 3 Rechtschreibung, 4 Sachlicher, 5 Zusammenfassung,
  6 Aufzählung, 7 Weiterschreiben, 8 Gliederung (Hauptpunkte als verschachtelte Liste),
  9 Erklären, 0 Stichpunkte → Text.
- **Belegen:** Rechtsklick auf eine Taste › **Bearbeiten …** oder der Stift oben in der Leiste (Desktop-App auch Menü
  **KI › Tasten belegen …**): Name, Art und Auftrag festlegen; **Eingabe übernehmen** holt den
  Text aus dem Eingabefeld (z. B. aus dem Verlauf), **Werkseinstellung** setzt die Taste zurück.
  Gespeichert wird nur auf diesem Gerät. Sichtbare Plätze ohne Auftrag zeigen „–“. Art **In neuem Tab speichern**:
  bearbeitet die Markierung bzw. ohne Markierung das ganze Dokument und legt das Ergebnis gleich in einen neuen Tab –
  z. B. eine Taste „Englisch“ mit dem Auftrag „Übersetze ins Englische“; das Original bleibt unverändert.
- **Systemanweisung …** (im Dialog „Tasten belegen“): die Grundanweisung an die KI für alle Aufträge (Rolle und
  Stil, ab Werk englisch) ändern; **Standard** stellt den mitgelieferten Text wieder her. Nur auf diesem Gerät gespeichert.
  Die technischen Regeln (mitgeschickter Text, Einfügestelle, Nachfragen) hängt MiniMark immer selbst an.
- **Art** einer Taste – sie bestimmt, was mit dem Ergebnis passiert (worauf, bestimmt die Markierung, sonst das ganze Dokument):
  - **Bearbeiten:** die Antwort ersetzt den Text – je nach Auftrag nur die Wörter oder auch den Aufbau.
  - **Schreiben:** der Text um die Schreibmarke; die Antwort wird dort eingefügt.
  - **Antwort:** die Antwort kommt unten in den Chat und ersetzt nichts; **Darunter einfügen** setzt sie ins Dokument.
  - **In neuem Tab speichern:** wie Bearbeiten, das Ergebnis kommt in einen neuen Tab.
  - **Automatisch** (auch für alles, was du selbst eintippst): nach den Wörtern des Auftrags, im Zweifel mit Frage (siehe oben).

**Anhänge:** Mit der Büroklammer neben dem Senden-Knopf, durch Ziehen auf die KI-Leiste oder durch Einsetzen ins
Eingabefeld hängst du Dateien an: Word (`.docx`, wird wie beim Word-Import umgewandelt, mit Bildern), PDF, Bilder und
jede Textdatei (Markdown, Text, Code, Makefile, plist …; von `.webloc`/`.url` geht die Adresse mit). Sie stehen als Kärtchen über dem Eingabefeld und gehen mit dem nächsten Auftrag an die KI; sie bleiben beim
Chat dieses Tabs, bis du sie mit × entfernst (dann gehen sie auch in Nachfragen nicht mehr mit). Ist nichts markiert,
steht der Chip auf **„Anhänge → neuer Tab“**: das Dokument geht nicht mit, das Ergebnis öffnet
sich in einem neuen Tab mit dem Namen des ersten Anhangs (z. B. „Checkliste.md“). Beispiel: Word-Checkliste und eine
Vorlage `.md` anhängen, „Konvertiere die Checkliste im Stil der Vorlage“. PDFs gehen an Claude, ChatGPT und OpenRouter als
Dokument (bis 20 MB), an alle anderen (z. B. LM Studio) als Text (gescannte Seiten als Bild – dafür braucht das Modell Bildverständnis).
Andere (binäre) Dateien werden mit einem Hinweis im Chat abgelehnt.

**Frühere Eingaben:** Im leeren Eingabefeld holt ↑ die letzten Eingaben zurück (↓ blättert
vor). Die Uhr oben rechts im Eingabefeld zeigt die Liste mit Suchfeld; × entfernt einen Eintrag, **Verlauf
löschen** alle. Gespeichert werden die letzten 50 Eingaben (nur dein Auftragstext, nicht der
Dokumenttext), nur auf diesem Gerät. Angehängte Dateien merkt sich MiniMark mit dem Auftrag, solange es läuft (letzte 10 Aufträge
mit Dateien, zusammen höchstens 60 MB): holst Du den Auftrag zurück, sind sie wieder angehängt. Nach einem Neustart kommt nur
der Text zurück.

**Der Chat:**
- **Eingabefeld:** ↩ bzw. das Enter-Symbol unten rechts im Feld schickt ab, ⇧↩ macht eine neue
  Zeile. Das Feld wächst mit dem Text.
- In deiner Nachricht steht klein, was mitgeschickt wurde (z. B. „Markierung · 318 Zeichen“).
- **Antwort:** Sie läuft Wort für Wort ein; das Stopp-Quadrat (an Stelle des Enter-Symbols) oder Esc hält an.
  Solange die KI arbeitet, pulsiert die Antwortblase, oben im Chat läuft ein Balken, und unten in der
  Antwortblase steht, ob sie gerade nachdenkt oder schreibt, wie lange schon, wie viele Wörter es sind und welcher Teil.
  Du kannst währenddessen im Dokument oder in einem anderen Tab weiterarbeiten: Im Tab des Dokuments pulsiert
  dann ein kleiner KI-Stern ✦ vor dem Namen, bis die KI fertig ist.
- **Gelbe Markierung:** Die Stelle, auf die sich die Antwort bezieht, bleibt im Dokument gelb markiert,
  bis du übernimmst (in der Textansicht als gelber Rahmen um die Zeilen).
- **Übernehmen:** Unter der letzten Antwort steht ein blauer Knopf für das Hauptziel – **Markierung
  ersetzen**, **Absatz ersetzen**, **Dokument ersetzen**, **An der Schreibmarke einfügen** oder **Darunter
  einfügen**. Erst jetzt kommt die Antwort ins Dokument. **▾** daneben bietet die anderen Ziele:
  ersetzen, an der (aktuellen) Schreibmarke einfügen, darunter einfügen, **In neuem Tab speichern**, **Dokument kopieren und dort übernehmen**, außerdem
  **Nochmals fragen (neue Antwort)** (dieselbe Anfrage noch einmal an die KI) und **Änderungen zeigen** (rot = entfällt,
  grün = neu) sowie **Anfrage anzeigen …** (genau das, was an die KI ging: Systemanweisung, Auftrag, mitgeschickter
  Text) und **Originalantwort anzeigen …** (die Antwort genau so, wie sie von der KI kam, mit dem Ende jedes Teils).
  **Kopieren** legt die Antwort in die Zwischenablage.
- **Abgebrochene Antwort:** Endet eine Antwort an der Längengrenze oder mitten in einer Tabelle, einem Abschnitt oder einem
  Link, steht darunter ein roter Hinweis und der Knopf **Fortsetzen**: Die KI schreibt genau dort weiter, beide Teile werden
  eine Antwort.
- **Konvertieren mit Vorlage:** Hängen eine Datei (PDF, Word, Markdown) und eine Vorlage (Markdown, Word) an einem Auftrag wie
  „Konvertiere … mit … als Vorlage“, bietet MiniMark zuerst „Mit Vorlage importieren“ an (schneller, vollständig, Bilder aus der
  Datei); „Trotzdem an die KI“ schickt den Auftrag wie gewohnt – die Vorlage dann nur für die Gestaltung (ihre Bilder gehen nicht
  mit), die Datei mit ihren eigenen Bildern.
- Wurde die Stelle inzwischen verändert, sucht MiniMark den ursprünglichen Text im Dokument. Findet es ihn
  nicht, fragt es, ob die Antwort stattdessen an der Schreibmarke eingefügt werden soll.
- **In neuem Tab speichern:** legt nur die Antwort in einen neuen, ungespeicherten Tab („… KI.md“). Bei Aufträgen
  zum ganzen Dokument kommen die Seiteneinstellungen (Seite, Rand, Schrift …) immer mit. Beim ganzen
  Dokument (z. B. einer Übersetzung) kommen die Einstellungen des Dokuments mit (Seite, Rand, Logo …) und Kopf- und
  Fußzeilen aus der Antwort – so entsteht z. B. die englische Fassung als eigenes Dokument; das Original bleibt unverändert.
- **Dokument kopieren und dort übernehmen:** auch mit gedrückter ⇧-Taste auf den blauen Knopf – MiniMark klont den Tab
  und übernimmt die Antwort nur in der Kopie, genau wie im Original (ersetzen bzw. einfügen).
- **Ganzes Dokument übersetzen oder überarbeiten:** Ein eigener Auftrag wie „Übersetze …“, „Korrigiere …“ oder „Kürze …“
  ersetzt das Dokument (statt die Antwort darunter anzuhängen).
- **Nur Text oder auch Aufbau:** Bei Aufträgen, die einen Text ersetzen (Bearbeiten, Übersetzen, Korrigieren …), erkennt
  MiniMark am Auftrag, ob nur die Wörter oder auch der Aufbau geändert werden sollen. Im Zweifel fragt es nach
  (**Nur Text** / **Auch Aufbau**).
  - **Nur Text** (z. B. Übersetzen, Korrigieren, Umformulieren, Kürzen): Die KI bekommt nur die Wörter, in nummerierten
    Stücken; Tabellen, Kästen, Textfelder, Bilder, Formatierung und der ganze Aufbau bleiben genau so, wie sie sind – es kann
    nichts wegfallen, egal wie das Dokument gebaut ist. Das geht auch bei sehr langen Dokumenten. Unten steht „Teil 2 von 6“
    usw., beim Auftrag „nur Text“. Gibt die KI ein Stück nicht sauber zurück, fragt MiniMark es noch einmal an; klappt es
    dann immer noch nicht, bleibt es unverändert, und ein Hinweis (⚠) nennt die Zahl.
  - **Auch Aufbau** (z. B. Sortieren, in eine Tabelle oder Liste umwandeln): Das Dokument geht in einem Stück mit,
    damit die KI es als Ganzes umbauen kann; eine lange Antwort setzt sich von selbst fort. Bilder sowie die Daten von
    Textfeldern und Formen gehen nur als kurze Platzhalter mit und kommen unverändert zurück. Fehlen in der Antwort
    Kästen oder Textfelder des Originals, steht ein Hinweis (⚠) darunter – vor dem Übernehmen prüfen.
- **Lange Antworten:** Erreicht die Antwort der KI ihre Höchstlänge, fordert MiniMark die Fortsetzung automatisch an und
  fügt sie nahtlos an (bis zu 8 Teile) – z. B. für die Umwandlung einer langen Checkliste.
- **Unvollständige Antwort:** Wird die Antwort trotzdem abgeschnitten oder abgebrochen, oder hat das Ergebnis deutlich weniger
  Abschnitte, Tabellen und Überschriften als das Dokument, steht unter dem Chat eine Warnung (⚠).
- Nach dem Übernehmen steht unter der Antwort „✓ Übernommen“; der Chat bleibt erhalten. Der übernommene
  Text ist markiert – ein weiterer Auftrag bezieht sich dann auf ihn.
- ⌘Z nimmt eine übernommene Änderung in einem Schritt zurück. Der übrige Text bleibt unverändert.

## 15. Einstellungen

Zahnrad-Knopf, ⌘, (Mac) bzw. Strg+, (Windows/Linux). Der Dialog hat drei Gruppen – Allgemein,
Übersetzen & KI, Desktop-App bzw. Updates –, links steht die Bezeichnung, rechts die Einstellung.
Sprache und KI-Anbieter wählst du aus einer Liste. Erklärungen stehen hinter dem Zeichen **ⓘ**:
Zeigen mit der Maus blendet sie ein, ein Klick (oder Tippen) hält sie fest.

- **Farbschema:** Hell, Dunkel, Gemischt oder Automatisch (folgt dem Betriebssystem). **Gemischt:** Oberfläche
  dunkel, das Dokument selbst (auch in der Textansicht) wie bei Hell. In der Desktop-App auch unter Darstellung › Farbschema.
- **Sprache:** Deutsch oder Englisch. Beim ersten Start gilt die Systemsprache.
- **Externe Links:** Vor dem Öffnen eines Links nachfragen (an/aus). Gilt für Webseiten,
  E-Mail-Adressen und (Desktop-App) Dateien, die ein anderes Programm öffnet – nicht für Sprünge
  im Dokument und Links auf andere Markdown-Dateien.
- **Erweitertes MD:** Werkzeuge für Gestaltung außerhalb des Markdown-Standards zeigen (an/aus,
  ab Werk an) – siehe Kapitel 19. **Standard-MD:** Hinweis beim Verlassen, d. h. wenn ein Dokument kein Standard-Markdown mehr ist (an/aus).
  Die genauen Erklärungen stehen hinter den (i)-Knöpfen.
  Bei der Erstinstallation und nach jedem Update auf eine neue Version (z. B. 1.3.2 → 1.3.3) fragt ein kurzer Dialog
  einmal, ob du mit Standard-Markdown oder mit Erweitertem MD arbeiten willst; die Wahl landet hier. In Nextcloud kommt die Frage nicht, dort ist Erweitertes MD immer eingeschaltet.
- **Autokorrektur:** beim Tippen ersetzen (an/aus) – siehe Kapitel 4.
- **Einstellungen:** **Exportieren …** sichert Einstellungen und KI (Anbieter, Prompt-Tasten, Systemprompt, DeepL-Glossar,
  eigene Wörter) in eine Datei `.mmsettings` – mit Passwort verschlüsselt (AES-256) und dann auch mit allen API-Schlüsseln,
  ohne Passwort ohne Schlüssel. Ein Auge im Passwortfeld zeigt die Passwörter im Klartext; die Wiederholung ist rötlich,
  bis sie mit dem Passwort übereinstimmt, dann grünlich. **Importieren …** übernimmt eine solche Datei auf einem anderen Gerät (bei Verschlüsselung
  nach Eingabe des Passworts): gleichnamige Einstellungen werden überschrieben, alle anderen bleiben; danach startet MiniMark
  neu. Nicht dabei: Zoom, Breiten von Seitenleisten, Verläufe und installierte Wörterbücher – die gehören zum Gerät.
- **DeepL:** API-Key eintragen oder entfernen.
- **KI-Assistent:** Liste der KI-Anbieter (lokal oder Cloud, frei anzulegen) und welcher gerade arbeitet – siehe Kapitel 14.
- **Desktop-App** (Web-Version): Download-Hinweis beim Start, Downloads, Changelog.
- **Updates** (Desktop-App): automatisch nach neuen Versionen suchen, „Jetzt prüfen“,
  **Downloads …** (immer: die Dateien aller Plattformen, auch ohne Update), Changelog.
- **Standard …** (unten links) setzt alle Einstellungen auf den Anfangszustand zurück; API-Schlüssel bleiben erhalten.

## 16. Updates

Die Desktop-App prüft beim Start und alle 12 Stunden, ob es eine neue Version gibt.
- **Hinweis:** Oben erscheint eine Leiste mit **Update** und **Changelog**.
- **Installation:** **Herunterladen** lädt die Datei direkt in den Ordner „Downloads“, mit
  Fortschrittsanzeige und **Im Finder zeigen** am Ende; installiert wird wie beim ersten Mal.
  Auf dem Mac öffnet **Installieren …** das Image und beendet MiniMark gleich mit (ungespeicherte
  Tabs werden wie immer abgefragt) – danach MiniMark einfach in „Programme“ ziehen, ohne die
  Meldung, dass die App noch verwendet wird. Unter Windows startet **Installieren …** das Setup
  und beendet MiniMark ebenso. Unter Linux richtet **Installieren …** das neue AppImage in
  `~/Applications` ein (samt Starter und Symbol im App-Menü) und bietet danach **Neu starten** an.
  Startet man ein heruntergeladenes AppImage unter Linux zum ersten Mal (z. B. direkt aus
  „Downloads“), fragt MiniMark **MiniMark einrichten?** – **Einrichten** kopiert es nach
  `~/Applications`, legt den Starter an und startet von dort neu; **Nur so starten** fragt nicht wieder.
  Beim Schließen des Dialogs oder Beenden während eines Downloads fragt MiniMark nach.
  Automatische Updates gibt es nicht.
- **Web-Version:** Sie meldet eine neue Version mit dem Knopf **Neu laden**.

## 17. Tastenkürzel

| Aktion | Mac | Windows/Linux |
|---|---|---|
| Neuer Tab | ⌘T (Web: ⌥⌘T) | Strg+T (Web: Strg+Alt+T) |
| Öffnen | ⌘O | Strg+O |
| Speichern / Speichern unter | ⌘S / ⇧⌘S | Strg+S / Strg+Umschalt+S |
| Tab schließen | ⌘W (Web: ⌥⌘W) | Strg+W (Web: Strg+Alt+W) |
| Geschlossenen Tab wieder öffnen | ⇧⌘T (Web: ⌥⇧⌘T) | Strg+Umschalt+T (Web: Strg+Alt+Umschalt+T) |
| Tab 1–9 (9 = letzter) | ⌘1 … ⌘9 (Web: ⌃1 … ⌃9) | Strg+1 … Strg+9 |
| Nächster / vorheriger Tab (Desktop-App) | ⌃⇥ / ⌃⇧⇥ | Strg+Tab / Strg+Umschalt+Tab |
| Drucken | ⌘P | Strg+P |
| Rückgängig / Wiederholen | ⌘Z / ⇧⌘Z | Strg+Z / Strg+Umschalt+Z (auch Strg+Y) |
| Fett / Kursiv / Unterstrichen | ⌘B / ⌘I / ⌘U | Strg+B / Strg+I / Strg+U |
| Durchgestrichen | ⇧⌘X | Strg+Umschalt+X |
| Code / Link | ⇧⌘K / ⌘K | Strg+Umschalt+K / Strg+K |
| Tiefgestellt / Hochgestellt | ⌃⌘T / ⌃⌘H | Strg+# (auch Strg+=) / Strg+Umschalt++ |
| Ausrichtung links / zentriert / rechts / Blocksatz | ⌘L / ⌘E / ⌘R / ⌘J | Strg+L / Strg+E / Strg+R / Strg+J |
| Schrift größer / kleiner | ⇧⌘. / ⇧⌘, | Strg+Umschalt+. / Strg+Umschalt+, (auch Strg+<) |
| Formatierung entfernen | ⌃Leertaste | Strg+Leertaste |
| Format kopieren / übertragen | ⇧⌘C / ⇧⌘V | Strg+Umschalt+C / Strg+Umschalt+V |
| Ausschneiden / Kopieren / Einsetzen | ⌘X / ⌘C / ⌘V | Strg+X / Strg+C / Strg+V |
| Absatz (Standard) | ⇧⌘N (auch ⌥⌘0) | Strg+Umschalt+N (auch Strg+Alt+0) |
| Überschrift 1–6 | ⌥⌘1 … ⌥⌘6 | Strg+Alt+1 … Strg+Alt+6 |
| Zitat / Codeblock | ⌥⌘7 / ⌥⌘8 | Strg+Alt+7 / Strg+Alt+8 |
| Nummerierte Liste / Aufzählung / Checkliste | ⇧⌘7 / ⇧⌘L (auch ⇧⌘8) / ⇧⌘9 | Strg+Umschalt+7 / Strg+Umschalt+L (auch Strg+Umschalt+8) / Strg+Umschalt+9 |
| Trennlinie | ⇧⌘- | Strg+Umschalt+- |
| Seitenumbruch (in einer Tabelle: Zeile darunter) | ⌘↩ | Strg+Enter |
| Markup-/Textansicht | ⇧⌘E | Strg+Umschalt+E |
| Suchen / Suchen und ersetzen | ⌘F / ⌥⌘F (auch ⌃H, ⇧⌘H) | Strg+F / Strg+H |
| Weitersuchen / rückwärts | ⌘G (auch F3) / ⇧⌘G (auch ⇧F3) | Strg+G (auch F3) / Strg+Umschalt+G (auch Umschalt+F3) |
| Bilder neu laden (Desktop-App) | ⇧⌘R | Strg+Umschalt+R |
| Zurück / Vorwärts nach Sprung | ⌥⌘← / ⌥⌘→ | Alt+← / Alt+→ |
| Zoom größer / kleiner / 100 % | ⌘+ / ⌘- / ⌘0 | Strg++ / Strg+- / Strg+0 |
| Einstellungen | ⌘, | Strg+, |
| Seitenleiste „Inhalt“ ein-/ausblenden | ⌃⌘S | Strg+Umschalt+O |
| KI-Assistent ein-/ausblenden | ⌥⌘J | Strg+Alt+J |
| Tabulator / Absatz einrücken | ⇥ im Text / ⇥ am Absatzanfang, ⇧⇥ | Tab / Tab am Absatzanfang, Umschalt+Tab |
| Link öffnen / Sprung | ⌘-Klick | Strg-Klick |
| KI-Taste (im Eingabefeld der KI-Leiste) | ⌘1 … ⌘0 und ⇧⌘1 … ⇧⌘0, sofort senden mit ⌥ dazu | Strg+1 … 0 und Strg+Umschalt+1 … 0, sofort senden mit Alt dazu |
| Zelle weiter / neue Zeile in Zelle | ⇥ / ↩ oder ⇧↩ | Tab / Enter oder Umschalt+Enter |

## 18. Fehlermeldungen

Kann MiniMark eine Datei nicht lesen oder schreiben oder ein Bild nicht laden, sagt die
Meldung in Worten, was los ist, zum Beispiel:

> Speichern fehlgeschlagen: das Laufwerk ist schreibgeschützt (EROFS)

Der Code in Klammern ist nur ein Zusatz für Rückfragen. Die Tabelle zeigt, was die
Meldungen bedeuten und was zu tun ist.

Liefert der KI-Assistent keinen Text, steht im Chat der Grund, den die KI selbst meldet – z. B. „Your credit balance is
too low“ (Guthaben aufgebraucht), „Anfrage abgelehnt“ oder „Antwort zu lang“ (dann einen kleineren Teil markieren).

| Meldung | Code | Was tun |
|---|---|---|
| vom System nicht erlaubt | EPERM | Mac: Systemeinstellungen › Datenschutz & Sicherheit › Dateien und Ordner – MiniMark den Zugriff erlauben; prüfen, ob die Datei gesperrt ist |
| keine Zugriffsberechtigung | EACCES | Rechte der Datei bzw. des Ordners prüfen oder an einem anderen Ort speichern |
| Datei oder Ordner nicht gefunden | ENOENT | Pfad prüfen – verschoben, umbenannt oder gelöscht? |
| die Datei ist schon vorhanden | EEXIST | anderen Namen wählen |
| Ordner statt Datei bzw. umgekehrt | EISDIR, ENOTDIR | Pfad prüfen |
| kein Speicherplatz mehr frei | ENOSPC | Platz schaffen |
| das Laufwerk ist schreibgeschützt | EROFS | an einem anderen Ort speichern |
| die Datei wird von einem anderen Programm benutzt | EBUSY | das andere Programm schließen |
| Dateiname oder Pfad zu lang bzw. ungültig | ENAMETOOLONG, EINVAL | kürzeren oder anderen Namen wählen |
| Anmeldung erforderlich / Zugriff verweigert | HTTP 401, 403 | Adresse prüfen – der Server gibt die Datei nicht frei |
| auf dem Server nicht (mehr) gefunden | HTTP 404, 410 | Adresse bzw. Basis-Adresse prüfen |
| Fehler auf dem Server | HTTP 5xx | später noch einmal versuchen |
| keine Verbindung zum Server | – | Internetverbindung und Adresse prüfen |
| Zeitüberschreitung | – | später noch einmal versuchen |
| der Browser hat den Zugriff nicht erlaubt | – | Web-Version: die Frage des Browsers nach der Freigabe bestätigen oder die Datei in den Website-Einstellungen erlauben |
| die Datei lässt sich nicht lesen | – | Web-Version: Datei in einem anderen Programm schließen und neu öffnen |
| die Datei wurde inzwischen verändert | – | Web-Version: Datei neu öffnen |
| Die Datei ist gerade in Nextcloud gesperrt | HTTP 423, 503 | MiniMark hat es schon mehrmals versucht (nach 0,5, 1, 2 und 3 Sekunden) – einen Moment warten und noch einmal speichern |
| Dialog „Nicht gespeichert“ | – | zu einer verkürzt gezeigten Base64-Zeile fehlen die Daten – **Als Kopie sichern …** wählen, das Original bleibt unverändert |
| der Speicherplatz des Browsers ist voll | – | Web-Version: nicht mehr benötigte Tabs schließen, Website-Daten anderer Seiten löschen |
| kein unterstütztes Bildformat / Datei zu groß | – | PNG, JPG, GIF, WebP, SVG oder BMP bis 50 MB verwenden |
| unerwarteter Fehler | beliebig | Vorgang wiederholen; bleibt der Fehler, die Meldung mit dem Code in Klammern weitergeben |

## 19. Erweitertes MD

Farben, Schriften, Ausrichtung und Seitenlayout gehören nicht zum Markdown-Standard. MiniMark speichert
sie deshalb als HTML in der normalen .md-Datei – in Formen, die auch andere Programme so weit wie möglich
verstehen. Die Datei bleibt eine .md-Datei.

**Anzeigen und Speichern geht immer.** Öffnest du eine Datei mit solcher Gestaltung, zeigt MiniMark sie
an und speichert sie vollständig – auch wenn der Schalter in den Einstellungen aus ist. Der Schalter
(**Einstellungen › Allgemein › Erweitertes MD**) schaltet nur die Werkzeuge ein bzw. aus – sofort beim
Umschalten, noch im Einstellungsfenster (Abbrechen nimmt es zurück), und für alle Dokumente.

**Ausgeschaltet:** Die Werkzeuge bleiben sichtbar und sehen normal aus (Schrift, Größe, Farben, Ausrichtung,
Seite einrichten, Seitenumbruch, Zweispaltig, Abstand, Formatvorlage). Seitenansicht und Standard-Ansicht gehen in beiden Modi –
im Standard-MD zeigt die Seitenansicht nur die Schalter nicht, die Dokumenteigenschaften schreiben („Wie ein Buch“, „Tabellen nicht teilen“). Fährt man
darüber oder klickt darauf, erscheint ein Hinweis mit dem Knopf **„Erweitertes MD einschalten“**. In der
Desktop-App gibt es dafür zusätzlich den Haken **Format › Erweitertes MD**.

**Werkzeuge (Schalter an):**
- **Gruppe „Schrift“** (zusätzliche Knöpfe):
  - **Schriftart** und **Größe** (in Punkt wie in Word, 8 bis 72; „Standard“ entfernt die eigene Größe; angezeigt wird die Größe an der Schreibmarke) gelten
    für den markierten Text. Ohne Markierung gelten sie für das, was du danach tippst. Die Schriften werden
    mit Ersatzschriften gespeichert, damit sie auf Mac, Windows und Linux ähnlich aussehen.
  - **Größe für Text | Abschnitt** (oben im Größen-Menü): „Abschnitt“ gibt den markierten Absätzen und Tabellen als
    Ganzes eine Schriftgröße – z. B. die ganze Vorflugkontrolle auf 8 pt. Dann werden auch Zeilenabstände und
    Tabellenränder kleiner, und die Größe steht nur einmal in der Datei. Steht die Schreibmarke in einem solchen
    Abschnitt oder sind Tabellen über ihren Griff ausgewählt (auch mehrere mit ⌘), ist „Abschnitt“ vorgewählt; ausgewählte
    Tabellen werden dann zusammen zu einem Abschnitt. Desktop-App: auch Format › Schriftgröße
    des Abschnitts.
  - **Freie Größe:** Im Feld oben im Größen-Menü jede Größe eintippen (z. B. 5 oder 5,5) und ↩ – wirkt wie ein Eintrag
    der Liste, auch auf ausgewählte Textfelder. Ist ein Textfeld gewählt, zeigt der Knopf seine Größe, und die Größe
    gilt nur für die gewählten Textfelder.
  - **Textfarbe:** Ein Klick auf das „A“ nimmt die zuletzt benutzte Farbe (Balken darunter), der Pfeil daneben
    öffnet die zuletzt benutzten Farben, **Automatisch** (Farbe entfernen) und **Farbe …** (Farbdialog, siehe „Farben“).
  - **Hintergrund:** Oben im Fenster wählst du, wofür er gilt: **Text** (markierter Satzteil), **Abschnitt**
    (Absatz an der Schreibmarke bzw. markierte Absätze, als farbiger Kasten) oder **Dokument** (ganze Seite;
    steht als `hintergrund` in den Dokumenteigenschaften). Beim Öffnen ist „Text“ gewählt, wenn innerhalb
    eines Absatzes markiert ist, sonst „Abschnitt“. Darunter die zuletzt benutzten Farben, **Keiner** und **Farbe …**. Im Farbdialog sind **Zart** halb durchsichtige Farben, **Kräftig** deckende
    Farben, die auch ausgedruckt gut sichtbar sind; Text darauf bleibt immer dunkel, auch im dunklen Modus.
    **Weiß bis Schwarz** bietet Weiß, drei Grautöne und Schwarz. Auf dunklem Grund (z. B. Schwarz) wird Text ohne
    eigene Farbe automatisch weiß – wie „Automatisch“ in Word.
    **Seite** färbt alle Seiten vom vorigen bis zum nächsten Seitenumbruch – im Druck und im PDF bis zum
    Papierrand, im Editor als farbig hinterlegter Bereich. So lassen sich z. B. die ersten Seiten gelb, die
    nächsten rot und der Rest weiß machen. **Keiner** entfernt den Hintergrund.
  - **In Tabellen** bietet das Fenster **Text**, **Zelle**, **Zeile**, **Spalte** und **Tabelle** (auch per Rechtsklick in
    eine Zelle › Hintergrund …). Hat eine Tabelle Farben, speichert MiniMark sie als HTML-Tabelle (Markdown-Tabellen
    kennen keine Farben); werden alle Farben entfernt, wird sie wieder eine Markdown-Tabelle. HTML-Tabellen aus
    anderen Dateien lassen sich direkt bearbeiten, wenn sie einfach aufgebaut sind (ohne verbundene Zellen).
  - **Formatierung entfernen** (T mit ×): entfernt im markierten Text Schriftart, Größe und Farben. Fett,
    Kursiv, Links usw. bleiben. Ohne Markierung gilt es für den ganzen formatierten Satzteil an der Schreibmarke.
- **Tabellen nummerieren** (Rechtsklick in eine Zelle): **Nummern 3.1, 3.2 …** (Tabellennummer und Zeile; die
  Tabellen werden durchgezählt) oder **Nummern 1, 2, 3 …** (nur Zeilen). Normal ist eine Tabelle ohne
  Nummerierung. Die Nummern stehen in einer zusätzlichen Spalte links, werden berechnet und stimmen nach jedem
  Einfügen sofort; in der Datei steht nur die unsichtbare Zeile `<!-- nummern: tabelle.zeile -->` bzw.
  `<!-- nummern: zeile -->` über der Tabelle. **Nur Tabellennummer** („1. Dokumente“, „2. Kabine“ …) steht als
  `<!-- nummern: tabelle -->`.
- **Seite** (Knöpfe in den Gruppen „Datei“, „Absatz“ und „Ansicht“):
  - **Seite einrichten** hat drei Reiter: **Seite** (Papier: Format, Ausrichtung, Rand oben/unten/links/rechts in mm mit
    kleiner Seitenvorschau; Text: Schrift, Größe, Dokumentdatum), **Kopf- und Fußzeile** (mit der Wahl Dokument /
    Titelseite / Diese Seite, Hintergrund und Logo) und **Optionen** (Titelseite, Tabellen, Inhaltsverzeichnis, Vorlage).
    Rechtsklick neben eine Seite öffnet gleich den Reiter „Kopf- und Fußzeile“. Ein **Rechtsklick in den Text** (markiert das Wort)
    oder in eine leere Stelle (z. B. hinter ein Satzende) zeigt **Ausschneiden**, **Kopieren**, **Einsetzen** und darunter dasselbe
    Seitenmenü (Tabellen, Links und Bilder behalten ihr eigenes Menü). In der **Seitenansicht** gibt es dasselbe Menü
    per Rechtsklick auf eine Seite; „Seitenansicht“ hat dort einen Haken – abwählen schaltet zurück zum Bearbeiten.
    Ändert sich das Layout (Rand, Schrift, Schriftgröße, Fenstergröße, Seitenleisten, nachladende Bilder), bleibt dieselbe
    Textstelle sichtbar.
    Jede Änderung im Dialog ist **sofort** im Text bzw. in den Seiten zu sehen, aber nur vorläufig: **Abbrechen** (oder Esc)
    stellt alles wieder her, erst **Übernehmen** speichert. Den Dialog an der dunklen Titelleiste zur Seite ziehen, damit er
    nicht verdeckt, was sich ändert.
  - **Seite einrichten** (Gruppe „Datei“): Format (A4, A5, A3, Letter, Legal), Hoch- oder Querformat, Rand (z. B. `20mm`, ohne
    Einheit gilt mm; mit vier Werten oben, rechts, unten, links; gibt es eine Kopf- bzw. Fußzeile, bleiben oben bzw. unten
    mindestens 10 mm frei, damit sie nicht abgeschnitten wird, mit Logo unten mindestens Logohöhe + 6 mm), Kopf- und Fußzeile mit je einem Feld links,
    in der Mitte und rechts; **⇧↩** in einem Feld beginnt eine neue Zeile (gespeichert als `<br>`), ↩ übernimmt. **Einsetzen** fügt Platzhalter ein: Seite `{seite}`, Seitenzahl gesamt `{seiten}`,
    Titel `{titel}` (Feld „Titel“ der Dokumenteigenschaften, sonst die erste Überschrift), Datum `{datum}`
    (das **Dokumentdatum** aus „Seite einrichten“, z. B. der Stand einer Checkliste; ohne Eintrag das heutige) und Heute
    `{heute}` (immer der Tag des Druckens). Die englischen Formen `{page}`, `{pages}`, `{title}`, `{date}`, `{today}` gelten
    genauso; die Knöpfe zum Einsetzen nehmen die Sprache der Oberfläche. Dieselben Platzhalter gehen auch **im Text** des Dokuments: im Editor stehen sie
    wie getippt, in Seitenansicht, Druck und PDF steht der Wert – bei `{seite}` die Seite, auf der die Stelle steht (nicht in
    Code). Auf Wunsch bleibt die erste Seite ohne Kopf- und Fußzeile. Alles steht danach in den
    Dokumenteigenschaften.
  - Weitere Einstellungen dort: **Titelseite** (der Inhalt bis zum ersten Seitenumbruch steht mittig auf einer eigenen
    Seite, z. B. Titel, Untertitel, Datum, Bild). Die Titelseite hat **eigene Kopf- und Fußzeile** (z. B. der
    Herausgeber in der Fußzeile, auf einer Linie mit dem Logo), siehe die Wahl „Titelseite“ im Reiter „Kopf- und Fußzeile“. Im Editor erscheint die Titelseite wie in der
    Seitenansicht: Inhalt mittig in Seitenhöhe, gestrichelter Seitenrahmen mit Kopf- und Fußzeile und Logo. „Zweispaltig“
    ist dort ausgegraut. Weitere Optionen: **Tabellennummern nach jedem Seitenumbruch neu
    bei 1 beginnen** und **Tabellen nicht über Seiten teilen** (für alle Tabellen des Dokuments). Auch ohne diese
    Einstellung werden kurze Tabellen (bis halbe Seitenhöhe) nie geteilt, und die Kopfzeile einer langen Tabelle steht
    am Seitenende nie allein, sondern mit mindestens zwei Zeilen.
  - **Schrift und Schriftgröße** des ganzen Dokuments (ebenfalls in „Seite einrichten“), z. B. Helvetica/Arial 9 pt. Text mit
    eigener Schrift oder Größe behält sie.
  - **Zeilenabstand** des ganzen Dokuments (ebenfalls in „Seite einrichten“): Standard, 1, 1,15 (wie Word
    „Einfach“), 1,3, 1,5 oder 2. Der Word-Import übernimmt ihn aus dem Original. Enge Tabellen folgen ihm und haben dann wie in
    Word keinen zusätzlichen Abstand über und unter dem Text einer Zeile.
  - **Logo:** **Bild wählen …** setzt ein Bild oben (in die Kopfzeile) oder unten auf jede Seite – jeweils links, in der Mitte
    oder rechts, mit wählbarer Höhe (Standard 15mm); ein Logo oben liegt hinter dem Kopfzeilentext, der dann an der Oberkante des Logos steht; der Rand oben wächst mit. Die Textfarbe von Kopf- und Fußzeile lässt sich in den Dokumenteigenschaften mit `kopfzeile-farbe:` bzw. `fusszeile-farbe:` setzen (z. B. `weiß` oder `#1f4e9c`); der Word-Import übernimmt sie automatisch. Das Bild wird in den Dokumenteigenschaften eingebettet; große Bilder verkleinert MiniMark dabei.
    Zu sehen in der Seitenansicht, im Druck und im PDF.
  - **Nummerierte Tabellen im Inhaltsverzeichnis** (Standard: an, abschaltbar): Beim Einfügen bzw. Aktualisieren des
    Inhaltsverzeichnisses stehen Tabellen mit Nummer („1. Dokumente“) unter ihrer Überschrift, mit Seitenzahl im Druck.
  - **Wahl im Reiter „Kopf- und Fußzeile“: Dokument / Titelseite / Diese Seite** (wie beim Hintergrund-Fenster). **Dokument** zeigt alle
    Einstellungen. **Titelseite** (nur mit eingeschalteter Titelseite) zeigt deren Kopf- und Fußzeile und Hintergrund.
    **Seite** gilt für die Seiten vom vorigen bis zum nächsten Seitenumbruch: eigene Kopf- und Fußzeile (leere Felder:
    wie im Dokument) und Hintergrund – wie Abschnitte in Word. Vorgewählt ist, wie der Dialog geöffnet wurde: Datei-Menü
    → Dokument, **Rechtsklick neben die Seite** (Rand oder Fläche drumherum) → Seite bzw. Titelseite. Gespeichert wird
    das am Seitenumbruch (`data-kopfzeile`, `data-fusszeile`, `data-hintergrund`), für die ersten Seiten in den
    Dokumenteigenschaften. **Standard** setzt alle Felder auf die Grundeinstellung (Schriftgröße 9 pt, Fußzeile „Seite x von y“).
  - **Vorlage:** Häkchen „Dieses Dokument ist eine Vorlage“. Beim Speichern fragt MiniMark dann: **Als neues Dokument
    speichern …** (Kopie ohne Vorlage-Vermerk, z. B. eine neue Checkliste aus der Vorlage) oder **Vorlage überschreiben**.
    So bleibt eine Vorlagen-Datei mit allen Seiteneinstellungen geschützt.
  - **Punktlinien im Inhaltsverzeichnis** (Standard: an): In Seitenansicht, Druck und PDF führen Punkte vom Eintrag zur
    Seitenzahl, die Aufzählungspunkte entfallen. Im Editor sieht man die Punkte schon, mit „#“ als Platzhalter für die
    Seitenzahl. Abschaltbar in
    „Seite einrichten“.
  - **Seitenumbruch** (Gruppe „Einfügen“, Knopf mit Menü „Seitenumbruch | Leerseite“; ⌘↩ bzw. Strg+Enter wie in Word;
    Desktop-App: Menü Einfügen › Seitenumbruch bzw. Leerseite) fügt an der Schreibmarke einen Umbruch ein: mitten im Absatz wird er geteilt, am Anfang kommt der Umbruch davor, sonst danach.
    **Leere Seite** (z. B. damit ein Kapitel in einer gebundenen Checkliste wieder rechts beginnt): zwei Seitenumbrüche
    direkt hintereinander (Menüpunkt „Leerseite“ oder ⌘↩ zweimal). Dazwischen entsteht eine Seite mit dem Hinweis „Diese Seite wurde absichtlich leer
    gelassen“ (in Dokumenten in allen anderen Sprachen „This page is intentionally left blank“; die Sprache
    erkennt MiniMark am Text, nach einer Übersetzung passt sich der Hinweis also von selbst an). Eigener Text: Seite
    einrichten › Seite › **Leerseite** (Dokumenteigenschaft `leerseite`). Ein Inhaltsverzeichnis wird beim Einfügen oder
    Löschen von Seitenumbrüchen und Leerseiten automatisch aktualisiert. Hintergrund sowie Kopf- und Fußzeile des ersten
    Umbruchs gelten auch nach der Leerseite weiter. **Löschen:** ← am Anfang der Zeile nach dem Umbruch bzw. Entf am Ende
    der Zeile davor entfernt genau einen Umbruch; Rechtsklick auf den Umbruch bietet „Seitenumbruch löschen“ und – bei
    einer Leerseite – „Leerseite löschen (beide Umbrüche)“, außerdem „Auf linker Seite beginnen“ (siehe Seitenansicht); Kopf- und Fußzeile mit Seitenzahl bleiben.
    Im Editor zeigt ein gestrichelter Kasten zwischen den beiden Umbrüchen die leere Seite an. Während die Seitenansicht
    neu berechnet wird, dreht sich in der Mitte ein Spinner.
  - **Zweispaltig** (Knopf neben dem Seitenumbruch, in der Desktop-App auch Menü Format › Zweispaltig mit Haken): Die markierten Absätze und Tabellen stehen in zwei Spalten
    nebeneinander (noch einmal klicken: wieder einspaltig). Überschriften werden nicht zwischen den Spalten geteilt. In der
    Seitenansicht, im Druck und im PDF fließen lange Tabellen in die nächste Spalte weiter (mit wiederholter Kopfzeile) –
    außer **Tabellen nicht über Seiten teilen** im Seitendialog ist an, dann bleibt jede Tabelle in einer Spalte. Im Editor
    bleibt jede Tabelle ganz in einer Spalte. Kurzer Text nach dem Abschnitt steht nicht allein auf einer Seite.
    In der Seitenansicht und im Druck steht unter einem abgeschnittenen Tabellenteil rechts ein kräftiger Pfeil → und über
    dem fortgesetzten Teil links derselbe Pfeil; der fortgesetzte Teil bekommt oben wieder eine Linie und beginnt mit
    der Kopfzeile der Tabelle, hinter deren Text kursiv „(fortgesetzt)“ steht – bei Spalten wie bei Seiten. Am besten passt ein zweispaltiger Abschnitt auf eine Seite; ist er länger, mehrere Abschnitte mit
    Seitenumbruch dazwischen anlegen. In der Datei steht `<div style="column-count:2;column-gap:2em">` um den Inhalt.
  - **Seitenansicht** (Gruppe „Ansicht“) zeigt das Dokument in Seiten, so wie es gedruckt wird – mit Kopf- und Fußzeile,
    Seitenfarben und Seitenzahlen im Inhaltsverzeichnis. **Drucken …** druckt diese Seiten (im Druckfenster
    auch „Als PDF sichern“), das **Kreuz** rechts oben („Vorschau schließen“, oder Esc) kehrt zum Editor zurück. Änderungen, z. B. in „Seite
    einrichten“, erscheinen sofort. Knöpfe, die in der Seitenansicht nichts bewirken, sind grau. Beim Umbruch gilt: eine
    Überschrift (auch eine kurze fette Zeile) steht nie allein unten; von einem Absatz stehen unten und oben mindestens zwei
    Zeilen; Tabellen werden nur zwischen Zeilen geteilt, die Kopfzeile wiederholt, und alle Teile behalten die Spaltenbreiten.
    Ein zweispaltiger Abschnitt beginnt noch auf derselben Seite, wenn sein erster Block dort Platz hat. Unter jeder Seite steht
    ihre Nummer (wird nicht gedruckt).
    Tastenkürzel (Esc, Zoom, Drucken, Suchen, ⌘Z …) wirken auch, wenn man in die Seiten geklickt hat. **Suchen** (⌘F)
    hebt die Treffer in den Seiten hervor, ↩ springt weiter. Die Seitenansicht ist unveränderlich: Das Ersetzen-Feld ist dort ausgeblendet, Ersetzen geht nur im Editor. Weblinks öffnen sich im Browser,
    die Fußnotenzahl springt zur Fußnote (‹ führt zurück). **Doppelklick** (oder Rechtsklick › „Hier bearbeiten“) wechselt
    in den Editor genau an diese Stelle (ein doppelt angeklicktes Wort bleibt dort markiert); das ↩ an einer Fußnote springt zum Verweis zurück; im Rechtsklickmenü steht auch „Kopieren“, wenn Text markiert ist. Der Zoom (unten rechts)
    wirkt auch hier, mit einem eigenen Wert – Bearbeiten und Seitenansicht merken sich ihren Zoom getrennt; ist genug Platz, stehen zwei Seiten nebeneinander. **Wie ein Buch** (oben rechts):
    die erste Seite allein, danach 2 und 3, 4 und 5 … nebeneinander – linke Seiten haben gerade Nummern. Im Buch wird eine
    Tabelle nur auf die gegenüberliegende Seite geteilt: müsste man umblättern, um ihre Fortsetzung zu sehen, beginnt sie
    (samt Überschrift davor) auf der nächsten, linken Seite; ist sie länger als eine Doppelseite, wird sie dort weiter
    geteilt. Daneben **Tabellen nicht teilen**. Beide Schalter sind dieselben wie in Seite einrichten › Optionen („Wie ein
    Buch“, Dokumenteigenschaft `buch`, ohne Angabe: an; „Nicht über Seiten teilen“): Umschalten in der Seitenansicht ändert
    das Dokument (es gilt als geändert, ⌘Z nimmt es zurück). Drucken und „Als PDF-Dokument exportieren“ folgen dieser Einstellung. **Auf linker Seite beginnen**
    (Rechtsklick auf einen Seitenumbruch): im Buch beginnen die Seiten danach links, nötigenfalls mit einer Leerseite
    davor – z. B. zwischen Vorflugkontrolle und Normal-Checkliste. Im Editor steht am Umbruch „· beginnt links“. **Diese Seiten im
    Querformat** (Rechtsklick in den Text oder auf eine Seite der Seitenansicht): die Seiten vom Seitenumbruch davor bis zum
    nächsten stehen quer – für eine breite Tabelle zwischen Hochformat-Seiten (wie ein Abschnitt in Word). Gespeichert am
    Umbruch als `data-seite="quer"` (für die Seiten vor dem ersten Umbruch: Dokumenteigenschaft `seite-anfang: quer`); ein neuer
    Umbruch in diesem Teil übernimmt die Angabe. Im Editor und im Lesemodus sind alle Teile so breit wie eine Seite im
    Hochformat – der Text der Querformat-Seiten bricht neu um, eine breitere Tabelle lässt sich seitlich schieben; am Umbruch steht „· Querformat“. Drucken, PDF und Word-Export haben
    die gedrehten Seiten ebenso; der Word- und der PDF-Import übernehmen quer gestellte Abschnitte bzw. Seiten. Ein Klick auf einen Eintrag im
    Inhaltsverzeichnis springt zum Ziel und hebt es kurz hervor.
  - **Editor wie das Papier:** In MiniMark-Dokumenten hat der Editor die Proportionen des Papiers (Format minus Rand
    links und rechts) und wird auf die gewohnte Breite vergrößert. Zeilenumbruch, Einzug und Ausrichtung sehen deshalb im
    Editor genauso aus wie in der Seitenansicht und im Druck, nur größer – auch wenn die Werkzeuge der erweiterten
    Gestaltung ausgeblendet sind. Der Zoom unten rechts vergrößert zusätzlich. Das Feld „Dokumenteigenschaften“ wird
    nicht mitvergrößert.
  - **Codeblöcke, Zitate, Hinweiskästen und Inhaltsverzeichnis** verhalten sich genauso wie Formeln (siehe
    unten), wenn ihr Inhalt schmaler ist als der Text: Beim Platzieren werden sie so schmal wie ihr Inhalt. Ein Zitat rastet
    nur links als normal ein (Ausrichtung richtet beim Zitat den Text aus). **Breite Blöcke** (Zeilen über die ganze Breite)
    werden seitwärts gezogen **eingerückt** – in Tab-Schritten wie mit ⇥/⇧⇥; nach oben oder unten gezogen wandern sie an
    eine andere Stelle.
  - **Formeln frei platzieren**: Eine Formel in eigener Zeile lässt sich wie eine Tabelle anfassen
    (an der Formel selbst oder an ✥) und seitwärts bzw. an eine andere Stelle ziehen. Rastet sie links, in der Mitte oder
    rechts ein, wird das ihre normale Ausrichtung (wie über den Knopf „Ausrichtung“); dazwischen behält sie ihre Lage
    (in der Datei die Zeile `<!-- position: 20mm, 0mm -->` über der Formel). Im Menü (… bzw. Rechtsklick) stehen
    **Textumbruch** – oben und unten, links bzw. rechts umflossen – und **Position zurücksetzen**. „Ausrichtung“ holt
    eine frei platzierte Formel wieder in den Text. Seitenansicht, Druck und Word-Export übernehmen die Lage.
  - **Frei positionieren** (Bilder und Tabellen): Ein **Bild an sich selbst**, eine **Tabelle am Streifen rechts neben
    oder unter ihr** (Mauszeiger wird zum Kreuz) – oder beide an **✥ links oben**, das beim Überfahren erscheint
    (oben angefasst bleibt die blaue Linie bei der Maus) mit der Maus in jede Richtung ziehen; ein Klick auf ✥ wählt das Objekt aus und
    zeigt seinen Anker (⌘ und ⇧ für mehrere). Esc während des Ziehens bricht ab – alles bleibt, wie es war. Das Objekt bleibt an seiner Textstelle
    verankert (⚓ am linken Rand, gestrichelte Linie zum Objekt, solange es ausgewählt ist) und wandert mit, wenn sich der
    Text davor ändert. Senkrecht steht es immer **zwischen zwei Absätzen** (bzw. Tabellen, Listen) – dort entsteht Platz,
    der Text darüber und darunter bleibt, wie er ist; nie Text daneben. Es bleibt im Textbereich (nicht in den Rändern). Ein zentriertes oder rechts ausgerichtetes Objekt wird beim Ziehen oder Größe-Ändern frei platziert und behält dabei seine Höhe; die Ausrichtung entfällt. Beim Größe-Ändern bleibt die Kante gegenüber dem Anfasser stehen, die gezogene Kante hält am Textrand an.
    **Rastungen** mit Hilfslinien (wie beim Spaltenziehen): linker und rechter Rand, Mitte auf der Seitenmitte, linker und rechter Rand sowie Mitte des Objekts direkt darüber und die alte Stelle (gestrichelter
    Rahmen). Beim Ziehen gleitet das Objekt über den Text, eine **blaue Linie** zeigt die Lücke, in der es landet (liegt sie außerhalb des Fensters, sagt ein Hinweis am Fensterrand, vor welchem Absatz); an der alten Stelle wird der Rahmen kräftig. Mehrere Objekte in derselben Lücke stehen untereinander. Eingerastet hält es fest, erst ein Ruck zieht es ab – auch am Anfang von der alten Stelle.
    Senkrecht klebt es zuerst an seiner Höhe; nach oben oder unten mit einem Ruck abziehen, beim Zurückschieben rastet es
    wieder ein. Am oberen und unteren Fensterrand rollt das Dokument weiter, sobald man die Maus deutlich dorthin bewegt (nicht schon, wenn der Griff beim Fassen am Fensterrand steht) – höchstens bis Anfang bzw. Ende des Dokuments; das Objekt bleibt immer im Dokument. Ist die Ausgangsstelle zugleich eine Rastung (z. B. Seitenmitte), erscheinen Rahmen und grüne Linie. Ein Bild, das mit ⌘C/⌘V kopiert wird,
    kommt an die Schreibmarke (nur der waagrechte Versatz bleibt). **Esc** beim Ziehen bricht ab, **⌘Z** macht es rückgängig, Rechtsklick › **Position zurücksetzen** stellt
    es wieder in den Text. Seitenansicht und Druck zeigen es an derselben Stelle. Gespeichert wird beim Bild
    `data-pos="20mm 15mm"`, bei der Tabelle die Zeile `<!-- position: 20mm, 15mm -->` darüber (waagrecht ab dem linken
    Rand, senkrecht ab der Ankerstelle); andere Programme zeigen das Objekt einfach an der Ankerstelle. Nicht in
    Tabellenzellen, Listen, Zitaten und zweispaltigen Abschnitten.
  - **Tabellen und Bilder verschieben und kopieren:** Zwei Griffe, zwei Bedeutungen – *was man sieht, zieht man*:
    das **Objekt selbst** ziehen platziert es frei (siehe oben), den **Anker ⚓** ziehen hängt es an eine andere
    Textstelle. Der Anker erscheint am linken Rand, sobald ein Bild oder eine Tabelle ausgewählt ist (Klick aufs Bild bzw.
    auf ✥); beim Ziehen zeigt eine blaue Linie, wohin es kommt. Ein frei platziertes Objekt
    bleibt dabei auf der Seite stehen – nur sein Bezug im Text ändert sich; ein Objekt im Text wandert an die neue Stelle.
    ⌥ beim Loslassen kopiert statt zu verschieben (die Kopie steht an der neuen Textstelle); solange ⌥ gedrückt ist, zeigen Mauszeiger und Anker ein „+“. Das Menü steht unter … rechts oben. Oder **anklicken** und mit **⌘C / ⌘X** kopieren bzw. ausschneiden,
    Schreibmarke an die neue Stelle setzen und **⌘V**. Eine Tabelle kommt mit allen Einstellungen (Rahmen, Nummerierung,
    Ausrichtung, Schriftgröße) als eigener Block neben den Absatz; im zweispaltigen Abschnitt in die Spalte, in die man
    den Anker zieht. Alle anderen Objekte (Verzeichnis, Codeblock, Zitat, Formel …) werden an ✥ gezogen.
  - **Zweispaltige Abschnitte** zeigen beim Darüberfahren einen gestrichelten Rahmen und eine Mittellinie. Die Blöcke
    laufen in ihrer Reihenfolge im Dokument erst links, dann rechts; MiniMark teilt so, dass beide Spalten etwa gleich hoch
    sind (Tabellen werden dabei nicht geteilt). Selbst bestimmen: Rechtsklick auf eine Tabelle bzw. einen Absatz im
    Abschnitt → **Ab hier rechte Spalte** – dieser Block und alles danach stehen rechts (noch einmal wählen: aufheben).
    In der Datei steht `<div style="break-before:column"></div>`, im Editor die Beschriftung „Spaltenumbruch“.
  - **Tabellen ohne Rahmen** zeigen beim Darüberfahren ein feines, gestricheltes Gitter, damit man sieht, dass es eine
    Tabelle ist. Gedruckt wird es nicht.
  - **Editor und Seitenansicht bleiben an derselben Stelle:** Die Seitenansicht öffnet dort, wo man im Editor gerade ist, und
    „Vorschau schließen“ zeigt im Editor die Stelle, an der man in der Seitenansicht war – genau bis auf Tabellenzeile bzw. Listenpunkt.
  - **Abstand** (Knopf in der Gruppe „Einfügen“) fügt Leerraum ohne Text ein, z. B. zwischen Bild und Tabelle.
    Rechtsklick darauf: Höhe ½, 1, 2 oder 3 Zeilen, oder entfernen. In der Datei steht
    `<div style="padding-top:1.5em"></div>`.
  - **Zellen verbinden:** Rechtsklick in eine Zelle → „Mit der Zelle rechts verbinden“ (der Inhalt wandert in die
    verbundene Zelle); „Verbindung der Zellen aufheben“ trennt wieder. Die Tabelle wird dann als HTML gespeichert
    (`colspan`). Ohne Verbindung läuft langer Text weiterhin in leere Nachbarzellen über, wenn das eingeschaltet ist.
  - **Als Standard-Markdown sichern …** (Datei-Menü) schreibt eine Kopie ohne MiniMark-Erweiterungen
    (keine Seitenumbrüche, Schriften, Farben, Kopf- und Fußzeilen; nur Ausrichtung bleibt) – für andere Programme.
  - **Neues Dokument:** bleibt reines Markdown, wird mit Erweitertem MD aber in 9 pt gezeigt. Sobald eine
    MiniMark-Erweiterung dazukommt (Farbe, Ausrichtung, Tabellengestaltung, Seitenumbruch …), legt MiniMark die
    Dokumenteigenschaften mit Schriftgröße 9 pt an.
  - **Hinweis „Kein Standard-Markdown mehr“:** erscheint einmal je Dokument, sobald es die erste Erweiterung bekommt.
    Auch „Seite einrichten“ oder andere Dokumenteigenschaften zählen dazu. **Rückgängig** nimmt diesen Schritt zurück,
    **Verstanden** behält ihn. Wird das Dokument mit ⌘Z wieder Standard-Markdown, erscheint der Hinweis beim nächsten Mal erneut.
    In den Einstellungen abschaltbar. Auch Einrücken (Absatz oder Block) ist eine Erweiterung und löst den Hinweis aus.
  - **Standard-Markdown-Ansicht** (Ansicht, Knopf mit dem Auge): zeigt das Dokument so, wie andere Markdown-Programme es
    sehen – ohne Einzüge, Farben, Schriften, Seitenumbrüche. Nur ansehen: Tippen, Klicken, +Absatz-Linie, Griffe und
    Kontextmenü sind dort aus. Die Stelle bleibt beim Umschalten gleich: die Schreibmarke erscheint dort als blinkender Strich
    an derselben Textstelle und Höhe; wurde in der Ansicht weitergescrollt, zeigt der Editor danach dieselbe Stelle. Schließen mit dem Kreuz rechts in der blauen Leiste, demselben Knopf, **Esc** oder **⌘Z**;
    jeder andere Befehl (z. B. ⇧⌘E) beendet die Ansicht ebenfalls. In der Leiste
    öffnet **In Standard-MD umwandeln** die Standard-Fassung in einem neuen Tab („Name-standard.md“, noch nicht gesichert),
    mit der Schreibmarke an derselben Stelle; das Original bleibt unverändert.
  - **Kopieren mit Gestaltung:** Kopierter Text kommt in Word, Pages oder Mail mit Schrift, Größe, Farben,
    Hintergründen und Tabellenrahmen an. Innerhalb von MiniMark wird weiter der Markdown-Text eingefügt.
  - **Textansicht:** HTML-Kennzeichen der Gestaltung (`<span …>`, `<div …>`, Tabellen-Tags, Kommentare) und
    eingebettete Bilddaten sind blass, damit der eigentliche Text hervortritt.
  - **Als PDF-Dokument exportieren …** (Gruppe „Datei“ und Datei-Menü › Export; Desktop-App: Ablage › Exportieren › „Als PDF-Dokument (.pdf) …“) schreibt in der Desktop-App die Seiten direkt als
    PDF-Datei; im Browser öffnet es das Druckfenster (dort „Als PDF sichern“ wählen).
  - **Drucken** (⌘P) druckt MiniMark-Dokumente (`minimark: 1` in den Dokumenteigenschaften) immer über die
    Seiten, also mit Kopf- und Fußzeile und Seitenfarben. Andere Dokumente druckt MiniMark wie bisher.
  - Das **Inhaltsverzeichnis** bekommt in der Seitenansicht, im Druck und im PDF die Seitenzahlen; im
    Editor und in anderen Programmen bleibt es eine Liste mit Links.
- **Formatvorlagen** (Knopf „Vorlage“ neben dem Absatzformat, Gruppe „Absatz“): gespeicherte Gestaltung für
  markierten Text (**Zeichen**, z. B. „Warnung“ rot und fett) oder ganze Absätze (**Absatz**, z. B. „Titelbalken“ mit
  Hintergrund). Ein Klick wendet die Vorlage an; „Ohne Vorlage“ nimmt sie wieder weg. **Vorschläge** (Warnung,
  Kleingedrucktes, Hinweis blau, Hinweis grau, Titelbalken, Zentriert fett) kommen beim ersten Gebrauch ins Dokument.
  **Neue Vorlage aus Markierung …** übernimmt die Gestaltung der Markierung unter einem Namen. **Vorlagen verwalten …**:
  „Aus Markierung“ legt eine Vorlage neu fest – alle Stellen mit dieser Vorlage ändern sich mit; Umbenennen, Löschen
  (der Text behält sein Aussehen). Die Vorlagen stehen in den Dokumenteigenschaften (`formatvorlagen:`). Eine Stelle
  gehört zu einer Vorlage, wenn sie genau so gestaltet ist; der Knopf ist dann blau, sein Tooltip nennt die Vorlage.
  Anlegen, Ändern, Umbenennen und Löschen von Vorlagen nimmt ⌘Z nicht zurück; das Anwenden auf Text schon.
- **Werkzeugleiste:** Gruppe „Absatz“: Absatzformat, Vorlage; Zitat, Hinweisbox, Ausrichtung,
  Zweispaltig. Gruppe „Einfügen“: Tabelle, Trennlinie, Bild, Emoji, Inhalts- und Bildverzeichnis, Seitenumbruch, Abstand.
- **Ausrichtung** (Knopf in der Gruppe „Absatz“): In Tabellen richtet er wie bisher die Spalte aus. Sonst
  richtet er den Absatz an der Schreibmarke bzw. die markierten Absätze aus: linksbündig, zentriert,
  rechtsbündig oder Blocksatz. Nochmals dieselbe Wahl oder „Linksbündig“ hebt die Ausrichtung auf.
  Bei einem gewählten Objekt (oder mit dem Strich davor/dahinter) gilt sie für das ganze Objekt – für alle gleich:
  Bild, Tabelle, Formel, Codeblock und Inhaltsverzeichnis wandern als Ganzes nach links, in die Mitte oder nach rechts
  (Code und Verzeichniseinträge bleiben darin linksbündig); bei Zitat und Hinweiskasten richtet sich der Text aus, der
  Strich bleibt links. Das Kettensymbol einer Überschrift zählt nicht mit (es hängt rechts daneben). Eine Formel in eigener Zeile steht ohne Angabe mittig – der Knopf zeigt dann „zentriert“;
  „Linksbündig“ setzt sie an den linken Rand, ⇥ rückt sie von dort in Tab-Schritten ein, ⇧⇥ wieder zurück.
- **Einzug verkleinern / vergrößern** (zwei Knöpfe in der Gruppe „Listen“, wie in Word): In Listen
  verschieben sie den Punkt eine Ebene höher bzw. tiefer (wie ⇧Tab bzw. Tab) – das geht immer, auch ohne
  den Schalter. Sonst rücken sie den Absatz bzw. die markierten Absätze in Stufen von zwei Zeichenbreiten
  ein oder aus – steht die Schreibmarke in einer Tabelle, die ganze Tabelle.
- **Bilder – Textumbruch wie in Word:** Rechtsklick auf das Bild bietet vier Arten:
  **Mit Text in Zeile** (das Bild steht im Text wie ein großes Zeichen; ein allein stehendes Bild rückt an den Anfang
  des folgenden Absatzes), **Bild links – Text rechts herum**, **Bild rechts – Text links herum** und **Oben und unten**
  (das Bild steht allein in seiner Zeile; ob links, mittig oder rechts, bestimmt der Knopf **Ausrichtung**). Die aktuelle
  Art hat einen Haken. Darunter beendet **Umfluss nach diesem Absatz beenden** das Herumfließen nach dem Absatz neben dem
  Bild – der nächste Absatz beginnt dann unter dem Bild (sonst fließt auch er herum, solange das Bild reicht, wie in Word).
  Steht die Schreibmarke in einem Absatz mit umflossenem Bild, wirkt „Ausrichtung“ weiterhin auf das Bild: Links- bzw.
  Rechtsbündig setzt es an den Rand, Zentriert stellt es allein in die Mitte. Beim Word-Export bleibt die Art erhalten.
- **Frei verschobene Bilder (wie in Word):** Ein Bild „links/rechts umflossen“ oder „in Zeile“ lässt sich am Bild selbst
  frei ziehen: Der Text fließt dabei **live** um das Bild, und zwar auf der Seite mit mehr Platz (zieht man es über die
  Mitte, wechselt die Seite und mit ihr der Haken im Menü). Der **Anker** wandert mit – an die Textstelle neben dem Bild;
  dort steht das Bild danach auch in der Datei. Ein Bild „Oben und unten“ bleibt beim Ziehen zwischen zwei Absätzen und
  bekommt dort einen eigenen Absatz. Liegen in einer Lücke mehrere Objekte, entscheidet beim Loslassen die Höhe:
  tiefer als die Mitte des anderen Objekts = danach, sonst davor – so steht es dann auch in der Datei. Ein Objekt „Oben
  und unten“ weicht einer umflossenen Tabelle bzw. einem umflossenen Bild nach unten aus, statt es zu überdecken. „Mit Text in Zeile“ hebt die freie Lage auf. Seitenansicht, Druck/PDF und Word-Export
  zeigen das Bild an derselben Stelle. Codeblöcke, Zitate, Hinweiskästen und Abschnitte mit Hintergrund stehen neben
  einem umflossenen Bild (laufen nicht darunter durch).
- **Tabellen – Textumbruch:** Rechtsklick in eine Tabelle zeigt unter **Textumbruch** drei Knöpfe (Name beim Überfahren):
  **Oben und unten (normal)** – der Grundzustand jeder Tabelle, wie in jedem Markdown-Programm: Text nur darüber und
  darunter, kein Kennzeichen in der Datei (Standard-Markdown) –, **Tabelle links – Text rechts herum** und **Tabelle rechts –
  Text links herum** (nur, wenn neben der Tabelle Platz für Text bleibt, nicht bei „Volle Breite“); bei umflossener Tabelle
  dazu **Umfluss nach diesem Absatz beenden**.
  **Ziehen an ✥:** Eine normale Tabelle **senkrecht** ziehen verschiebt sie nur zwischen die Absätze – sie
  bleibt normal und Standard-Markdown. Erst **seitwärts** (weg vom linken Rand) gezogen bekommt sie ein Kennzeichen
  `<!-- position: … -->` (bleibt „oben und unten“); „Oben und unten (normal)“ holt sie an den linken Rand zurück. Eine
  umflossene Tabelle fließt beim Ziehen live mit dem Text, auf der Seite mit mehr Platz, und rastet am Anfang des Absatzes
  ein, neben dem sie landet – das ist ihr Anker; gespeichert als `<!-- position: 0mm, 0mm, links -->` bzw. `rechts`.
  Seitenansicht, Druck/PDF und Word-Export (schwebende Tabelle) zeigen sie an derselben Stelle.
- Ausrichtung und Einzug wirken auf ganze Abschnitte: Ein Absatz in einer Liste, einem Zitat oder einem
  vorhandenen Abschnitt nimmt den ganzen Block mit.

- **Hinweis über dem Dokument:** Nutzt eine Datei Erweitertes MD und ist der Schalter aus, erscheint
  oben ein Hinweis. **Für dieses Dokument einblenden** zeigt die Werkzeuge nur in diesem Tab, solange er offen
  ist (in anderen Tabs nicht; beim Schließen ist es vergessen); der Hinweis zeigt das dann an und bietet
  **Ausblenden**. **Immer einblenden** schaltet den Schalter in den Einstellungen ein. ✕ blendet den Hinweis
  für diese Datei aus.
- **Dokumenteigenschaften:** Der Kopfbereich einer Datei (Zeilen zwischen zwei `---` ganz am Anfang)
  erscheint als Kasten. Ein Klick klappt ihn auf. In MiniMark-Dokumenten (`minimark: 1`) stehen dort feste
  Felder: Titel, Seite (Format), Rand, Kopfzeile, Fußzeile, Hintergrund – ändern, ↩ bzw. Feld verlassen
  übernimmt. Andere Angaben stehen darunter nur zum Lesen; **Alle Angaben als Text bearbeiten …** öffnet
  alles zum Ändern. Bei Kopfbereichen anderer Programme gibt es nur **Als Text bearbeiten …**. Weitere
  Angaben, die MiniMark selbst einträgt: `hintergrund-anfang` (Farbe der Seiten vor dem ersten Umbruch) und
  `kopf-fuss-erste-seite: nein`. Die Farbe der Seiten nach einem Umbruch steht am Umbruch selbst
  (`<div style="break-after:page" data-hintergrund="…"></div>`).
- **Farbige oder anders geschriebene Satzteile** (`<span style="…">`), **ausgerichtete, eingerückte
  oder hinterlegte Abschnitte** (`<div align="…">` bzw. `<div style="…">` mit Leerzeile nach dem Anfang
  und vor dem Ende) erscheinen gestaltet und lassen sich wie normaler Text bearbeiten.
- **Bilder mit `align="left"` bzw. `align="right"`** stehen am Rand, der Text fließt herum.
- **Andere HTML-Blöcke** (z. B. eine Tabelle mit farbigen Zellen, ein Seitenumbruch) erscheinen fertig
  dargestellt. **Doppelklick** öffnet den HTML-Text zum Bearbeiten. Unsichtbare Blöcke (Seitenumbruch,
  Ende des Textumflusses) zeigt MiniMark als kleine Beschriftung, die nicht gedruckt wird.
- Was andere Programme davon anzeigen: GitHub zeigt die Ausrichtung, aber keine Farben und Schriften
  (der Text bleibt lesbar). Obsidian, Typora und die Vorschau von VS Code zeigen meist alles.

## 20. MiniMark als Nextcloud-App

### MiniMark als Nextcloud-App

MiniMark lässt sich als eigene App in eine Nextcloud installieren (Installer: siehe INSTALL.md). Danach steht
**MiniMark** im Nextcloud-Menü, und in der Dateien-App gibt es bei `.md`- und `.txt`-Dateien sowie bei Code-Dateien (dieselben Endungen und Namen wie beim
Öffnen in MiniMark, z. B. `.py`, `.asm`, `.pas`, `Makefile`) im Menü (…) den Eintrag
**Mit MiniMark öffnen**. Die Datei öffnet sich in MiniMark – im selben Browser-Tab bzw. App-Fenster anstelle der Dateien-App (zurück mit „Zurück“ des Browsers oder über das Nextcloud-Menü); **Sichern** schreibt in die Nextcloud-Datei zurück.
Ein Klick auf die Datei selbst öffnet weiter die Ansicht von Nextcloud.

In der Nextcloud-App (und im MiniMark von Fundus, wenn es im eigenen Tab läuft) öffnen **Öffnen …** (⌘O), **Sichern unter …** (⇧⌘S), das erste Sichern eines neuen Dokuments und
die Exporte (Word, HTML …) die **Nextcloud-Dateiauswahl**: oben „Alle Dateien“, „Favoriten“ (die Sterne aus Nextcloud)
und „Zuletzt“ (in MiniMark zuletzt geöffnete Nextcloud-Dateien), darunter der Ordnerpfad zum Anklicken, „Neuer Ordner“
und beim Öffnen ein Suchfeld für den Ordner. Ein Klick auf einen Ordner öffnet ihn; Doppelklick oder ↩ öffnet eine Datei,
mit ⌘/⇧-Klick mehrere (je ein Tab). PDF, Word und HTML werden wie beim Import umgewandelt; was MiniMark nicht öffnen kann
(Videos, Bilder …), ist grau. Beim Sichern: Dateiname unten, ein Klick auf eine Datei übernimmt ihren Namen, vor dem
Überschreiben fragt MiniMark. Die Auswahl beginnt im Ordner der aktuellen Datei, sonst im zuletzt benutzten.
**Vom Gerät öffnen …** bzw. **Auf dem Gerät sichern …** unten links führt zum gewohnten Dialog des Browsers (wo der
Browser keinen hat, z. B. Safari: Dateiauswahl bzw. Download). DeepL-Übersetzen gibt es in der Nextcloud-App nicht (braucht den
Webserver der Web-Version).

### Einbetten in Nextcloud (Fundus) – Adress-Parameter

MiniMark kann auf einem Nextcloud-Server liegen und Dateien direkt von dort öffnen und speichern, auch eingebettet
in eine andere Seite (z. B. die App **Fundus**). Gesteuert wird das über den Teil der Adresse nach `#`, mehrere
Angaben mit `&` verbunden, z. B. `index.html#nc=/remote.php/dav/files/jo/Notizen/Flug.md&embed=1&view=1`.

| Parameter | Wirkung |
|---|---|
| `nc=<WebDAV-Pfad>` | öffnet diese Nextcloud-Datei; Sichern schreibt dorthin zurück (Anmeldung bei Nextcloud nötig). Relative Links und Bilder im Dokument werden im selben Nextcloud-Ordner gesucht. |
| `embed=1` | eingebetteter Betrieb: nur ein Dokument (keine Tab-Leiste, kein „+“), keine Wiederherstellungskopie, Farbschema immer automatisch, keine Knöpfe für Handbuch und Einstellungen. Auf Touch-Geräten und im Notizmodus (`note=1`) ist die Werkzeugleiste eingeklappt; kurz geöffnet klappt sie nach dem Werkzeug von selbst wieder ein. |
| `view=1` | (mit `embed=1`) Lesemodus: nur das Dokument, nicht bearbeitbar, ohne Kopfbereich; Links öffnen mit einem Tipp, Codeblöcke lassen sich mit ihrem Knopf kopieren. |
| `note=1` | (mit `embed=1`) Notizmodus: ein leeres, namenloses Dokument zum Schreiben, ohne Datei; nichts wird gespeichert, die einbettende Seite holt sich den Text. ⌘/Strg+↩ meldet „erfassen“. |
| `find=<Wörter>` | mehrere Suchwörter durch einen senkrechten Strich getrennt: markiert sie im Dokument und springt zum ersten Treffer (↩ / ⇧↩ blättern). Wörter in `"…"` gelten als Wortgruppe. |
| `diag=1` | Messhilfe für Fehlersuche: zeigt Fenster- und Bildlaufwerte in einer Ecke. |

Die einbettende Seite (gleicher Server) steuert MiniMark mit Nachrichten `{mmFundus:{…}}`: `edit:true/false`
(Bearbeiten an/aus – aus sichert zuerst), `get:<id>` (liefert den Text als Markdown), `focus:true` (Cursor ans Ende),
`save:true` (sichern wie ⌘S; ein Sichern während des Sicherns wird nachgeholt), `getPos` (liefert die Lesestelle `pos:{i,off,y,fy}`; `fy` = Anteil des obersten
Blocks, der abgeschnitten ist, 0 … 1), `setPos` (stellt sie beim Laden wieder ein und hält sie, bis der Leser selbst rollt, tippt oder klickt),
`import:{name,data}` (Notizmodus: Word, PDF, HTML, Markdown oder Text übernehmen). MiniMark antwortet mit `ready`, `edit`,
`error` (auch wenn eine Datei nicht geöffnet werden kann, z. B. weil sie kein Text ist – vor `ready`), `progress:{loaded,total}` (Ladefortschritt), `build:{done,total}` (Aufbau eines großen Dokuments nach dem Laden, in Zeichen des Texts; die letzte mit `done` = `total`, gleich danach `finish:true` für die Schlussschritte, dann `ready`; mit `&build=0` in der Adresse am Stück wie bis 1.3.9.21), `open:<Pfad>` (Link auf eine andere Nextcloud-Datei), `get`+`md`,
`submit` und `imported:{ok,title|error}`. `exportHtml:{id}` liefert das Dokument, wie es gerade angezeigt wird, als eine eigenständige Webseite zum Teilen (`exportHtml:{id,ok,html,title}` bzw. `{id,ok:false,error}`): hell, Bilder eingebettet, Formeln als MathML, kein Nachladen und kein JavaScript, Links absolut, Fußnoten springen in der Datei, unter dem Titel Quelle, Autor und Datum aus dem Kopfbereich. `find:true` öffnet die Suchleiste (im Lese- und im Bearbeitungsmodus, auch bei eingeklappter Werkzeugleiste; ist sie offen: Suchtext markiert, neu suchen); mit `text:'…'` kommt der Suchbegriff von Fundus ins Suchfeld, wenn es leer ist – gesucht wird sofort, der Text ist markiert zum Überschreiben, die Leiste steht auf dem ersten Treffer (1/n); `find:false` schließt sie (mit Esc/× geschlossen, gibt MiniMark die Tasten selbst ans Dokument zurück); `focusDoc:true` legt den Fokus dorthin, wo Pfeile, Bild↑/↓, Leertaste und Pos1/Ende den sichtbaren Text scrollen – in jeder Ansicht (in der Textansicht beim Lesen scrollen die Tasten den Text, statt eine Schreibmarke zu bewegen); bei jedem Öffnen und Schließen – auf welchem Weg auch immer – meldet MiniMark `find:true/false`. Im Lesemodus sucht die Leiste nur (kein Ersetzen), ⌘F/Strg+F öffnet sie, ↩/F3/⌘G springen weiter; eine eigene Suche ersetzt die Fundus-Fundstellen und umgekehrt. Eingebettet sucht die Leiste nach den Regeln von Fundus, damit die Zahl übereinstimmt: Groß-/Kleinschreibung egal, jedes Wort für sich und auch als Wortanfang („term“ findet „terms“), Wörter in Anführungszeichen als Folge mit beliebigen Nicht-Buchstaben dazwischen („"long term"“ findet long-term, Long Term und eine Trennung am Zeilenende; Bindestrich, Striche und „/“ in einem Begriff gelten wie ein Leerzeichen, `long-term` findet dasselbe wie `"long term"`; als Anführungszeichen gelten " „ “ ” « », auch gemischt; ein nicht geschlossenes gilt bis zum Ende), `*` und `?` als Platzhalter, Begriffe unter 2 Zeichen (ohne `*` und `?`) zählen nicht. Mit „Regulärer Ausdruck“ sucht sie wie sonst; „Groß-/Kleinschreibung“ gilt weiter. Gelesene Dateien behält MiniMark eingebettet in einem eigenen Speicher
(höchstens 50 Dateien / 100 MB) und lädt sie nur neu, wenn sie sich geändert haben; bei Abmeldung wird er geleert.

**Aussehen:** MiniMark meldet beim Start `{mmFundus:{look:1}}`. Darauf und bei jedem Wechsel kann die einbettende Seite `{fundusLook:{scheme,accent,onAccent,paper,ink,muted,line,field,radius,font}}` schicken: `scheme` ist `light` oder `dark`, Farben als `#rrggbb`, `radius` eine Zahl in px, `font` eine Liste installierter Schriften. Jede Nachricht gilt für sich, was fehlt oder ungültig ist, bekommt MiniMarks eigenen Wert. Es ändern sich nur die Bedienelemente und Dialoge, nicht das Dokument, der Druck oder der Export. Zu schwache Farben gleicht MiniMark an, bis die Schrift lesbar ist (4,5 : 1).

Eingebettet gehen ⌘+ / ⌘− / ⌘0 (Windows/Linux: Strg) an den Browser, der die ganze Seite vergrößert; MiniMarks eigener Zoom bleibt
auf den Knöpfen in der Statuszeile. Ist eine Datei beim Sichern gesperrt (HTTP 423 oder 503), versucht MiniMark es viermal erneut.

**Sicherheitsregel (Content-Security-Policy) der Fundus-Kopie.** Die in Fundus eingebettete MiniMark-Kopie läuft auf demselben
Ursprung wie Nextcloud. Als zweite Schutzschicht setzt Fundus für sie (nur für sie – nicht für die Web- oder Desktop-Version)
diese Regel als HTTP-Kopfzeile (`minimark/.htaccess`, mod_headers):

```
Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:; media-src 'self' data: blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
```

Was sie verlangt: Daten nur vom und zum eigenen Server (WebDAV, Fortschritt, Speichern) – KI-Dienste und DeepL sind eingebettet
daher nicht erreichbar; Skripte, Formel-Schriften, Wörterbücher, PDF- und Word-Import, Rechtschreibprüfung (WebAssembly),
Code-Farben (Worker) nur aus dem eigenen Ordner (einen Service Worker gibt es in Nextcloud nicht); Bilder dürfen auch von fremden https-Adressen kommen oder
eingebettet sein (data:/blob:); keine Plug-ins (object), kein Umbiegen der Basisadresse, Formulare nur an den eigenen Server,
einbetten nur durch Seiten desselben Servers. Inline-Skripte sind noch erlaubt (`'unsafe-inline'`), weil MiniMark eine einzige
Seite mit eingebautem Skript ist. **Wer MiniMark erweitert, muss die Regel mitdenken:** jede neue fremde Quelle (Server, Schrift,
Bibliothek, Worker, Frame) braucht hier einen Eintrag, sonst funktioniert sie in Fundus nicht. Geprüft wurden unter der Regel:
Lesen mit Bildern und Suche, Bearbeiten und Sichern, Notiz, Import von Word/PDF/Markdown, Webseiten-Export, Formeln,
Rechtschreibung, Code-Farben – ohne einen Verstoß.

## 21. Lizenz

MiniMark © 2026 Jo Fabry (info@jofabry.de, [Projektseite](https://jofabry.de/index.html?project=projekt-minimark)) ist freie
Software unter der **GNU Affero General Public License, Version 3 oder später** (AGPL-3.0-or-later). Du darfst MiniMark nutzen,
weitergeben und verändern; wer eine veränderte Fassung anderen anbietet – auch über einen Server –, muss deren Quelltext unter
derselben Lizenz zugänglich machen. MiniMark wird **ohne jede Gewährleistung** geliefert. Der vollständige Lizenztext steht in
der Datei `COPYING`.

Mitgelieferte Teile anderer behalten ihre eigenen Lizenzen: highlight.js (BSD-3-Clause), KaTeX (MIT), Mermaid (MIT), pdf.js (Apache-2.0),
die Emoji-Liste gemoji (MIT), Hunspell für die Rechtschreibprüfung (LGPL 2.1) und die Wörterbücher (siehe `dict/LICENSES.txt`).
Die Texte liegen unter `vendor/LICENSE-*.txt`.

