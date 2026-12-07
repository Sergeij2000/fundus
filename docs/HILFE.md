# Fundus – Hilfe

## Was ist Fundus?

Fundus ist eine App auf deinem Nextcloud-Server, die im Hintergrund alle in deinem Account gespeicherten Dateien durchsucht, indiziert und die Schlagworte in eine Datenbank schreibt. Über einen Suchdialog findest du die auf dem Nextcloud-Server abgelegten Dateien mit Hilfe dieser Datenbank in Bruchteilen einer Sekunde und kannst sie dir anzeigen lassen. Zusätzlich kannst du mit Fundus Notizen, Links, Webseiten und Fotos sammeln. Alles, was du erfasst, liegt als ganz normale Datei in deiner Nextcloud.

## Suchen

Du suchst entweder in der Fundus-App auf deiner Nextcloud-Webseite oder in der eigenständigen Fundus-Web-App. Die Web-App läuft auf allen gängigen Geräten im Browser, am Computer wie auf dem Handy, und lässt sich auf dem Home-Bildschirm installieren (siehe „Installieren“ unten).

- Gib ein oder mehrere Wörter ein. Gefunden wird, was **alle** Wörter enthält. „Rechnung“ findet auch „Rechnungen“.
- **"In Anführungszeichen"** sucht genau diese Wörter in dieser Reihenfolge.
- **\*** steht für beliebige Zeichen, **?** für ein Zeichen, z. B. *rech\** oder *m?ller*.
- Ein einzelnes Wort in Anführungszeichen findet nur das ganze Wort: *"rechnung"* findet nicht „Rechnungen“.
- Ein einzelnes **?** im Suchfeld zeigt alle Sucheingaben als Tabelle; jede andere Eingabe blendet sie wieder aus.
- Wie bei Google – deutsch oder englisch:
  - *rechnung -telekom* – ohne Telekom; auch *-"telekom ag"* oder *-(a b)*
  - *rechnung ODER mahnung* (auch *OR* oder *|*) – eines von beiden; Klammern gruppieren: *(rechnung ODER mahnung) telekom*
  - *"rechnung \* telekom"* – der \* steht hier für ein oder mehrere ganze Wörter
  - *rechnung NAHE(5) telekom* (auch *AROUND(5)*) – höchstens 5 Wörter dazwischen
  - *100..500* – eine Zahl von 100 bis 500
  - *titel:rechnung* (*intitle:*) im Namen oder Dokumenttitel, *pfad:scans* (*inurl:*) im Ordner- oder Dateinamen, *text:rechnung* (*intext:*) nur im Inhalt
  - *typ:pdf* (*ext:*, *filetype:*; auch *typ:docx* oder *typ:bilder*; *typ:ocr* wirkt wie der Filter „OCR“), *ordner:/Scans* (*site:*), *nach:2025* (*after:*) und *vor:2025-06* (*before:*; Jahr, Monat oder Tag, Änderungsdatum) – sie gelten statt Art, Ordner und Zeitraum im Filter; über der Liste steht dann „Aus dem Suchfeld: …“.
- Mit dem **Filter** grenzt du nach Art, Ordner, Tag und Zeitraum ein und wählst die Sortierung.
- Ohne Suchwort zeigt die Liste die zuletzt geänderten Einträge.
- Ein Tipp auf das **Fundus**-Zeichen oben links (App) schaltet alle Filter aus und leert das Suchfeld.

## Die Liste

- Antippen öffnet einen Eintrag. Der zuletzt geöffnete hat einen **blauen Rahmen**.
- Mit dem **Stern** machst du einen Eintrag zum **Favoriten**. Wählst du im Filter **Favoriten**, klappen darunter zwei Möglichkeiten auf: **In Liste ganz oben** (voreingestellt) – deine Favoriten stehen oben, darunter alle anderen; **Nur Favoriten** – die Liste zeigt nur deine Favoriten. Beides in der Sortierung, die du im Filter gewählt hast.
- Einen **Clip löschen**: die Zeile nach links ziehen und auf den roten Mülleimer tippen. Er landet im Papierkorb von Nextcloud und lässt sich dort wiederherstellen.

## Ansehen und bearbeiten

- Notizen und Clips öffnen sich in **MiniMark**. Mit dem **Stift** bearbeitest du sie, der **Haken** sichert.
- **Musik** (MP3, M4A, FLAC, OGG/Opus) zeigt in der Liste und beim Abspielen ihr Albumcover sowie Titel, Interpret, Album und Jahr; danach kannst du auch suchen. Wählst du im Filter **Musik & Audio**, erscheinen dahinter **Interpret** (gleich vorgewählt), **Album** und **Titel**: damit suchst du deine Wörter nur dort, und die Liste zeigt nur Musik. Bei **Interpret** und **Album** zeigt die Liste die passenden Alben als „Interpret · Album“ mit dem Jahr darunter (Stücke ohne Album einzeln darunter); tippst du ein Album an, öffnet es sich wie ein Ordner mit seinen Stücken in der Reihenfolge auf dem Album, und Zurück bringt dich zu den Alben – auch mit derselben Wischgeste wie aus dem Player (Finger vom linken Rand nach rechts, am Mac zwei Finger nach rechts). Ohne Suchwort ist die Liste alphabetisch: bei **Interpret** die Alben nach Interpret (A–Z), je Interpret nach Jahr; bei **Album** nach Albumname; bei **Titel** die Stücke nach Titel – mit einer kleinen Überschrift beim ersten Eintrag jedes Buchstabens. Mit Suchwort siehst du die passenden Alben oder Stücke. Rechts steht dann eine Leiste A–Z (und # für Ziffern und Zeichen): Goldene Buchstaben kommen in der Liste vor, Punkte nicht. Tippe einen Buchstaben an oder fahr mit dem Finger an der Leiste entlang – die Liste springt zum ersten Eintrag mit diesem Anfangsbuchstaben, groß eingeblendet in der Mitte. Beim Scrollen ist der Buchstabe der gerade sichtbaren Einträge in der Leiste gold hinterlegt. Schließt du den Player oder gehst aus einem Album zurück, ist in der Liste das Stück markiert, das gerade spielt (bei Interpret und Album sein Album, in einem geöffneten Album das Stück), und die Liste zeigt es – ebenso, wenn du das Album öffnest, aus dem gerade Musik läuft, und wenn die Musik zum nächsten Stück wechselt. Schränkst du die Liste mit einem Suchwort ein und leerst das Suchfeld wieder, bleibt die Liste bei dem Eintrag stehen, den du gerade oben siehst. Cover, Clip-Bild und Datei-Symbol tragen auf ihrer rechten unteren Ecke einen Stern, um den das Bild als Viertelkreis ausgespart ist – in der Liste der App und der Nextcloud-Seite, am Cover im Player und in der Musikleiste unten: golden bei Favoriten, leer sonst; bei einem Album voll, wenn alle Stücke Favoriten sind, halb, wenn es nur einige sind. Ein ganzes Album machst du mit dem Stern hinter „… Titel“ (geöffnetes Album, App und Nextcloud-Seite) oder mit dem Stern am Albumcover in der Liste zum Favoriten: Alle Stücke werden Favoriten; sind es schon alle, nimmt derselbe Stern alle wieder heraus. Alle Schalter – Sterne, Sprache, Ortsnamen, Albumcover, „Alle neu suchen“, Bearbeiten – zeigen die Änderung sofort; Fundus schickt sie in der richtigen Reihenfolge an den Server, auch wenn du schnell hintereinander tippst. Lehnt der Server ab, springt die Anzeige zurück. Der Stern hinter „… Titel“ und die Sterne aller Stücke wechseln gemeinsam. In der Liste schaltet ein Tipp irgendwo auf Cover, Clip-Bild oder Datei-Symbol den Favoriten um (geöffnet wird der Eintrag mit einem Tipp auf seinen Text); im großen Player ein Klick auf den Stern am Cover – bei einem Album für alle seine Stücke. Im großen Player steht der Stern nur am Cover, nicht mehr oben in der Titelzeile. In der Musikleiste zeigt der Stern nur an. Umlaute und Akzente zählen zum Grundbuchstaben (Ä bei A). Hat nur ein Stück eines Albums ein Cover, zeigen die anderen Stücke im selben Ordner dieses mit. Hat ein Album in keinem seiner Stücke ein Cover, kann Fundus es aus dem Internet holen: Schalte im Konto-Menü **Albumcover aus dem Internet** ein. Fundus sucht dann im Hintergrund nach Albumname und Interpret, zuerst bei Deezer, dann bei Apple (iTunes), zuletzt bei MusicBrainz (sonst wird nichts übermittelt) und nimmt nur eindeutige Treffer. Sampler („Various“, „VA“, „Diverse“, „Verschiedene“ und ähnlich, oder Alben ohne Album-Interpret mit vielen verschiedenen Interpreten) sucht es nur nach dem Albumtitel; Zusätze wie „CD 1“, „1 v 2“, „\[Deluxe Edition\]“ oder „(Remastered)“ lässt es dabei zuerst weg. Findet es so nichts, sucht es ein zweites Mal unschärfer: mit Interpret und Albumname als freiem Suchbegriff, und nimmt einen Treffer dieses Interpreten, dessen Titel die Wörter des Albumnamens enthält – nur wenn er eindeutig ist. Durch eine Umstellung des Zeichensatzes verstümmelte Namen („Ã¼“ statt „ü“) repariert es für die Suche, deine Dateien bleiben unverändert. Unter einem Album ohne Treffer steht die nächste Antwort der Dienste, zum Beispiel „Apple: Interpret · Titel“ – daran siehst du, wie der Dienst das Album nennt. Passt sie, übernimmt **Übernehmen** ihr Bild als Cover des Albums (falsch übernommen: im Player „Cover aus dem Internet · entfernen“); das dauert je Album etwa eine Sekunde, bei vielen Alben also eine Weile. Deine Dateien bleiben unverändert. Unter einem solchen Cover steht im Player „Cover aus dem Internet · entfernen“: zweimal tippen entfernt ein falsches Cover, und für dieses Album wird nicht mehr gesucht. Unter dem Schalter im Konto-Menü steht, wie viele Cover geladen sind, wie viele Alben keinen Treffer hatten und wie viele noch offen sind. Ein Tipp auf „ohne Treffer“ zeigt diese Alben; „Neu suchen“ fragt sofort noch einmal nach, zum Beispiel nachdem du die Tags korrigiert hast; „Ausschließen“ (zweimal tippen) nimmt ein Album aus der Suche; unter „ausgeschlossen“ holst du es mit „Neu suchen“ wieder zurück. **Alle neu suchen** hinter den Zahlen nimmt alle Alben ohne Treffer auf einmal wieder in die Suche; sie zählen dann als „offen“, und die Suche im Hintergrund fragt sie in den nächsten Minuten neu ab. Solange gesucht wird, zeigt der Fortschrittsbalken oben eine Zeile „Albumcover-Suche“: wie viele Alben schon gesucht sind (geladen und ohne Treffer zusammen), von allen Alben ohne eigenes Cover. Antwortet bei einem Album dreimal kein Dienst, zählt es als „ohne Treffer“. Wird die Suche verbessert, kommen Alben „ohne Treffer“ noch einmal dran: bis dahin zählen sie als „offen“, und der Balken „Albumcover-Suche“ läuft mit. Wählst du „Musik & Audio“ ab, sind Interpret, Album und Titel auch abgewählt. Es ist immer nur einer der drei aktiv; ein zweiter Tipp schaltet ihn wieder aus. Die Stücke eines Albums stehen in der Liste immer zusammen und in ihrer Reihenfolge auf dem Album, auch deine Favoriten; die Alben selbst folgen der gewählten Sortierung. Musik spielt weiter, wenn du den Player schließt und neu suchst: Unten erscheint dann eine Leiste mit ⏮, Start/Pause und ⏭. Das graue × rechts hält die Musik an und blendet die Leiste aus. Ein Tipp aufs Cover bringt dich zurück zum Player mit dem Stück, das gerade spielt; schließt du ihn, siehst du das Album. Wählst du dort ein anderes Stück, während Musik läuft, spielt es sofort. Erst wenn du einen anderen Titel startest, endet sie. Die Knöpfe mit der „15“ neben Start/Pause springen 15 Sekunden zurück oder vor. Die kleinen goldenen Balken darunter bewegen sich, solange die Musik spielt. Über dem Cover steht, der wievielte Titel der Liste gerade spielt, z. B. „4 von 12“. Unter Album und Jahr steht das Format und die Bitrate (zum Beispiel „AAC · 256 kbit/s“; die Bitrate ist der Durchschnitt aus Dateigröße und Spieldauer). Auf dem Sperrbildschirm und im Kontrollzentrum springen ⏮ und ⏭ zum vorigen und nächsten Titel. Quer gehalten steht das Cover links und der Player rechts. Die Titelleiste des Players blendet sich nach 10 Sekunden aus; ein Tipp in den Player (nicht auf einen Knopf oder das Cover) oder die Maus an ihrem Platz holt sie zurück. Ist ein Titel zu Ende, startet der nächste Musiktitel der Liste von selbst (Fotos und Videos dazwischen werden übersprungen). Der Knopf rechts im Player schaltet **Wiederholen** um: aus (grau), die ganze Liste (gold mit Punkt) oder diesen Titel (gold mit „1“) oder **Zufällig** (gold mit gekreuzten Pfeilen): Die Stücke der Liste kommen in zufälliger Reihenfolge, jedes einmal, dann beginnt eine neue Runde; ⏮ geht den Weg zurück. Wischen und die Pfeiltasten folgen dem Knopf genauso. Der Stern links daneben spielt nur die Favoriten der Liste (gold = an); hat die Liste keine Favoriten, ist er blass. Ein Tipp auf den Lautstärke-Knopf öffnet darüber einen Regler: ganz unten ist stumm; das × am Fuß des Reglers schaltet sofort auf stumm. Nach 5 Sekunden ohne Bedienung schließt er sich von selbst. Die Lautstärke gilt für alle Titel. Ortsnamen und Albumcover aus dem Internet gibt es nur, wenn ein Administrator sie in den Nextcloud-Verwaltungseinstellungen unter „Fundus“ erlaubt; sonst sind die beiden Schalter im Konto-Menü ausgegraut („Vom Administrator abgeschaltet“). Fundus spielt Musik immer auf dem Gerät selbst; an AirPlay-Lautsprecher gibt es sie nicht weiter. iPhone und iPad lassen keine Seite die Lautstärke einstellen – dort schaltet der Knopf nur stumm, die Lautstärke regeln die Tasten am Gerät. Mit Trackpad oder Magic Mouse blättert ein Wischen genau einen Titel weiter.
- **Programmdateien** (z. B. .py, .c, .js, .swift, .asm, .bas – rund 190 Sprachen) öffnen sich ebenfalls in MiniMark, mit farbig hervorgehobenem Code. Im Filter findest du sie alle unter **Code**.
- Die **Lupe** (am Computer auch **⌘F** bzw. **Strg+F**) sucht im geöffneten Text, auch in PDFs und Textdateien. In der Liste springt ⌘F ins Suchfeld. Hast du vorher in Fundus gesucht, steht dein Suchbegriff schon im Feld – am Computer mit dem Cursor darin, sodass ↩ und ⇧↩ gleich zur nächsten bzw. vorigen Stelle springen –, sonst dein zuletzt gesuchtes Wort; tippst du ins Feld, öffnet sich darunter die Liste deiner zuletzt gesuchten Wörter – antippen übernimmt ein Wort, × entfernt es aus der Liste. Es ist dieselbe Liste wie beim Suchen in MiniMark. Die Lupe sucht nach denselben Regeln wie die Fundus-Suche und findet daher gleich viele Stellen.
- Bei Fotos und Bildern blätterst du mit Wischen oder den Pfeilen zum nächsten. Das **(i)** oben zeigt, wann und wo ein Foto aufgenommen wurde, mit welcher Kamera und welchen Einstellungen; bei Videos Länge und Größe. Es bleibt beim Blättern offen. Zum Schließen tippst du auf das (i) oder den Griff oder schiebst das Fenster am Griff nach unten. Auf der Nextcloud-Seite steht das (i) in der Zeile des Fotos.
- **Word-, Excel- und PowerPoint-Dateien** (auch LibreOffice) öffnen sich in der App in **Nextcloud Office**. Dort kannst du sie lesen und bearbeiten; Änderungen werden automatisch gesichert. Auf der Nextcloud-Seite öffnet Nextcloud sie selbst in Nextcloud Office.
- **PDFs** zoomst du mit zwei Fingern oder per Doppeltipp (der nächste Doppeltipp geht zurück auf Seitenbreite), am Computer mit Strg/⌘ + Mausrad, auf dem Trackpad oder per Doppelklick. Unten steht die Seite, die du gerade siehst.
- Über **Teilen** schickst du die Datei oder einen Link. Ein öffentlicher Link gilt zwei Tage und erlaubt nur Lesen.
- Unter **Eigenschaften** siehst und änderst du die Tags und weitere Angaben einer Notiz oder eines Clips.

## Erfassen

Der Knopf **+** öffnet „Erfassen“. Wähle, was du sichern möchtest:

- **Notiz**: freier Text.
- **Link**: eine Webadresse. Fundus sichert den Text der Seite mit.
- **Clip**: eine Webseite mit Text und Bildern, auch nur ein markierter Ausschnitt. Ist die Adresse ein PDF, sichert Fundus das PDF selbst als Dokument; die Suche findet seinen Text.
- **Dokument**: Markdown, Word, PDF oder HTML, als Original oder umgewandelt in einen Clip.
- **Fotos**: mit Datum und, wenn bekannt, dem Aufnahmeort.

Du wählst einen Ordner und kannst Titel und Tags vergeben.

## Fundus+: Webseiten direkt erfassen

Damit landet die Seite, die du gerade liest, mit einem Klick in Fundus, auch Artikel, für die du angemeldet bist. Die Einrichtung findest du unter **„Fundus+“ verwalten**:

- **Lesezeichen** für Safari und andere Browser am Computer.
- **Chrome-Erweiterung** für Chrome am Computer.
- **iOS-Kurzbefehl** im Teilen-Menü von iPhone und iPad.
- **Android**: Die Fundus-App erscheint nach der Installation im Teilen-Menü.

## Einstellungen

- **Sprache**: Deutsch, Englisch oder automatisch.
- **Ortsnamen**: Bei Fotos, die nur Koordinaten haben, schlägt Fundus den Ort nach. Dabei werden nur die Koordinaten verschickt. Standard ist aus.
- Auf der Nextcloud-Seite: **Ausnahmen** legen fest, welche Dateien und Ordner Fundus nicht einliest. **Dateien neu einlesen** bringt die Suche auf den neuesten Stand.

## Tasten am Computer

| **↑ ↓** | in der Liste den blauen Rahmen bewegen |
|---|---|
| **Enter** | den markierten Eintrag öffnen |
| **↑ ↓, Bild ↑ ↓** | in einer geöffneten Notiz oder einem Clip scrollen |
| **Esc** | zurück zur Liste |
| **← →** | bei Fotos, Videos und Musik blättern |
| **Leertaste** | ein Video oder Musik starten oder anhalten |
| **Medientasten** | bei einem Video oder einer Tondatei: Start/Pause; ⏮ an den Anfang, nochmal: voriger Eintrag; ⏭ nächster Eintrag (bei Fotos ohne Wirkung) |
| **⌘P / Strg+P** | die geöffnete Datei drucken |

## Gut zu wissen

- Neue Notizen und Clips sind nach wenigen Sekunden auffindbar. Andere neue Dateien liest Fundus im Hintergrund ein, das dauert bis zu einige Minuten.
- Bei sehr langen Texten liest Fundus nur den Anfang (etwa eine Million Zeichen) in die Suche ein.
- **Gescannte PDFs** (Bilder ohne Text) findet die Suche nur nach Namen und Ordnern – außer ein Administrator hat in den Nextcloud-Verwaltungseinstellungen unter „Fundus“ die **OCR-Erkennung** eingeschaltet. Welche deiner PDFs erkannt werden, legst du selbst fest: in den persönlichen Einstellungen von Nextcloud unter „Fundus“ – ein Schalter, die Ordner, in denen erkannt wird (Standard: alle), und Ordner, die ausgelassen werden (z. B. /Musik); mehrere Ordner trennst du mit ; oder ,. Dort schaltest du auch „Kleine Scans vergrößern“ ein (genauer bei Handyfotos, aber langsamer; anfangs aus). Dann bekommen solche PDFs im Hintergrund eine unsichtbare Textschicht und sind danach mit ihrem Inhalt auffindbar. Die Datei wird dabei ersetzt; das Original liegt im Versionsverlauf der Datei in Nextcloud. Das dauert je Seite einige Sekunden, bei vielen Scans also eine Weile; solange PDFs warten, zeigt der Fortschrittsbalken oben eine Zeile „OCR-Erkennung“ mit deinen PDFs und dem Tempo („… pro Stunde“). Erkannte PDFs tragen in der Liste ein „OCR“; ist es fehlgeschlagen, steht dort ein rotes **OCR** mit „fehlgeschlagen“ (der Grund erscheint, wenn du darauf zeigst). Im Filter zeigt „OCR“ nur die PDFs, die durch die Erkennung gegangen sind. Die Datei bleibt dann unverändert, und die übrigen PDFs laufen weiter. Sah das Ergebnis nicht stimmig aus (fast leer, andere Seitenzahl, unlesbar – kleiner als das Original ist dagegen normal), liegt es zum Ansehen neben der Datei als „….ocrmypdf\_error.pdf“ (aus „Scan.pdf“ wird „Scan.ocrmypdf\_error.pdf“; es lässt sich wie jedes PDF öffnen); es verschwindet, sobald das PDF später erkannt wird. Nur wenn Nextcloud das Original nicht aufbewahren konnte oder das Speichern scheiterte, hält die Erkennung für alle an – mit Hinweis in den Verwaltungseinstellungen. Dort stehen auch alle fehlgeschlagenen PDFs mit Datum, Grund und einem Link, der den Ordner in Dateien öffnet. Im PDF-Viewer der App steht dann links neben der Lupe ein Knopf **OCR**: Er legt den erkannten Text sichtbar über den Scan, so siehst du, wie gut die Erkennung war; zeigst du mit der Maus darauf, nennt er das Datum.
- Fundus zeigt nur Dateien, auf die du Zugriff hast. Deine Dateien und die Suche bleiben auf deinem Nextcloud-Server.

## Installieren

### Die Fundus-Web-App

Öffne Fundus auf deiner Nextcloud-Webseite und wähle im Menü (☰) **„Fundus im Browser öffnen/installieren“**. Beim ersten Mal meldest du dich einmalig mit Passwort und Bestätigungscode an, danach bleibt Fundus angemeldet. Dann installierst du die Seite als App:

- **iPhone und iPad** (Safari): Teilen-Knopf → „Zum Home-Bildschirm“.
- **Android** (Chrome): Chrome-Menü (⋮) → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **Mac** (Safari): Menü „Ablage“ → „Zum Dock hinzufügen“.
- **Mac oder PC** (Chrome): Installations-Symbol rechts in der Adressleiste oder Chrome-Menü → „Streamen, speichern und teilen“ → „Seite als App installieren“.

### Die Helfer zum Erfassen (Fundus+)

Alles Nötige findest du in Fundus unter **„Fundus+“ verwalten** (App: Konto-Blatt, Nextcloud-Seite: Menü). Richte nur ein, was du auf deinen Geräten brauchst:

- **Lesezeichen am Computer** (Safari und andere Browser): den Knopf „Fundus+“ in die Lesezeichenleiste ziehen. Auf einer Seite, die du sichern möchtest, einfach anklicken.
- **Chrome-Erweiterung am Computer**: laden und entpacken, den Ordner aufheben. In Chrome die Adresse *chrome://extensions* öffnen, oben rechts den „Entwicklermodus“ einschalten, „Entpackte Erweiterung laden“ wählen und den Ordner angeben. Danach gibt es einen Fundus-Knopf neben der Adressleiste und die Tasten Alt+Shift+F.
- **iOS-Kurzbefehl auf iPhone und iPad**: in „Fundus+“ verwalten die Serveradresse kopieren, dann den Kurzbefehl laden und hinzufügen. Er fragt dabei nach der Adresse deiner Nextcloud: hier einsetzen. Einmal einschalten: Einstellungen → Apps → Kurzbefehle → Erweitert → „Ausführen von Skripten erlauben“ und „Teilen großer Datenmengen erlauben“. Danach steht „Fundus+“ im Teilen-Menü von Safari. Bringt ein Fundus-Update einen neuen Kurzbefehl, musst du den alten „Fundus+“ eventuell zuerst in der Kurzbefehle-App von Hand löschen und den neuen dann wieder wie oben hinzufügen.
- **Android**: Hier brauchst du keinen eigenen Helfer. Sobald die Fundus-Web-App installiert ist, steht „Fundus“ im Teilen-Menü jeder App.
