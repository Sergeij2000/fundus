# Fundus – Hilfe

<a id="fh-top"></a>

## Inhalt

1. [Was ist Fundus?](#fh-what)
1. [Suchen](#fh-search)
1. [Die Liste](#fh-list)
1. [Ansehen und bearbeiten](#fh-view)
1. [Musik](#fh-music)
1. [Erfassen](#fh-collect)
1. [Fundus+: Webseiten direkt erfassen](#fh-plus)
1. [Gescannte PDFs (OCR)](#fh-ocr)
1. [E-Mail-Konten](#fh-mail)
1. [Einstellungen](#fh-settings)
1. [Tasten am Computer](#fh-keys)
1. [Installieren](#fh-install)
1. [Gut zu wissen](#fh-good)

<a id="fh-what"></a>

## Was ist Fundus?

Fundus ist eine App auf deinem Nextcloud-Server. Sie liest im Hintergrund alle Dateien deines Kontos – Namen, Inhalte und Angaben wie Titel, Interpret oder Aufnahmeort – und legt daraus einen Suchindex an. Damit findest du jede Datei in Bruchteilen einer Sekunde und kannst sie dir gleich ansehen.

Die ganze Arbeit läuft auf dem Server: Einlesen, Texterkennung und Suche. Die App auf deinem Gerät zeigt nur die Ergebnisse und lädt eine Datei erst, wenn du sie liest, bearbeitest oder abspielst.

Außerdem sammelst du mit Fundus Notizen, Links, Webseiten und Fotos. Alles, was du erfasst, liegt als ganz normale Datei in deiner Nextcloud.

<a id="fh-search"></a>

## Suchen

Du suchst in Fundus auf deiner Nextcloud-Seite oder in der eigenständigen Fundus-App. Die App läuft im Browser auf allen gängigen Geräten – Computer, Tablet, Handy – mit derselben Oberfläche und lässt sich installieren (siehe [Installieren](#fh-install)).

### Grundregeln

- Gib ein oder mehrere Wörter ein. Gefunden wird, was **alle** Wörter enthält. „Rechnung“ findet auch „Rechnungen“. Umlaute sind egal: *Mueller* findet auch „Müller“ und „Muller“, *Strasse* auch „Straße“. Zusammen oder getrennt geschrieben ist egal: *to do* findet auch „todo“, *todo* auch „to do“ – was genau so geschrieben ist wie eingegeben, steht vorn. Bei zwei oder mehr Suchwörtern kommen die Dateien zuerst, in denen sie nah beieinander stehen (höchstens drei Wörter dazwischen) – ganz oben die, bei denen das im Dateinamen oder in der Überschrift so ist, dann die mit den Wörtern nah im Text, darunter die übrigen; das gilt bei jeder Sortierung; innerhalb jeder Gruppe gilt die gewählte Reihenfolge, z. B. „neueste zuerst“.
- Zahlen mit Satzzeichen dazwischen sucht Fundus genau in dieser Folge, egal welches Zeichen sie trennt: *1\_2\_6\_6* findet „fundus\_v1\_2\_6\_6.zip“ und „1.2.6.6“, aber nicht „1\_2\_6\_66“. Ebenso *v1.2.6.6*, *IMG\_1234* oder *17.12.2026*. Aus dem Text nimmt Fundus nur bestimmte Folgen in sein Verzeichnis auf: Beträge (*19,90*, *1.234,56*), Datum und Uhrzeit mit Sekunden, Versionen und IP-Adressen, E-Mail-Adressen, Rechnungs-, Steuer- und Telefonnummern (*250912-55*, *030/123456*) und Folgen mit „\_“ – aus sehr zahlenreichen Texten die 200 häufigsten. Alle anderen (*A320-214*, *12,5*, *52.123456*) findet es trotzdem: Es sucht die Einträge, die alle Teile als Wörter enthalten, und prüft darin die genaue Schreibweise – das dauert etwas länger. Nur sehr kurze Folgen wie *3.4* findet es im Text nicht, wohl aber im Dateinamen, Pfad, Titel und in Tags. Nach einem Update nimmt Fundus die Folgen im Hintergrund neu in sein Verzeichnis auf (Fortschritt: „Wortlisten erstellen“); bis dahin findet es sie in älteren Einträgen nur im Dateinamen.
- Gesucht wird in deinen Dateien und in dem, was andere mit dir teilen (Freigaben, Gruppenordner, externe Speicher) – auch in der Liste ohne Suchwort. Solche Dateien stehen mit ihrem Pfad in deinen Dateien da.
- **"In Anführungszeichen"** sucht genau diese Wörter in dieser Reihenfolge. Ein einzelnes Wort in Anführungszeichen findet nur das ganze Wort: *"rechnung"* findet nicht „Rechnungen“. Eine Mailadresse gilt immer so, auch ohne Anführungszeichen: *hans@example.com* findet genau diese Adresse, nicht „ohans@example.com“. Platzhalter gehen darin weiter: *hans\*@example.com*, *\*@example.com*, *h?ns@example.\**.
- **\*** steht für beliebige Zeichen, **?** für ein Zeichen, z. B. *rech\** oder *m?ller*.
- Ein einzelnes **?** im Suchfeld zeigt alle Sucheingaben als Tabelle; jede andere Eingabe blendet sie wieder aus.
- Ohne Suchwort zeigt die Liste die zuletzt geänderten Einträge.

### Suchen wie bei Google

Deutsch und englisch:

| Eingabe | Wirkung |
|---|---|
| *rechnung -telekom* | ohne Telekom; auch *-"telekom ag"* oder *-(a b)* |
| *rechnung ODER mahnung* | eines von beiden (auch *OR* oder *\|*); Klammern gruppieren: *(rechnung ODER mahnung) telekom* |
| *"rechnung \* telekom"* | der \* steht hier für ein oder mehrere ganze Wörter |
| *rechnung NAHE(5) telekom* | höchstens 5 Wörter dazwischen (auch *AROUND(5)*) |
| *100..500* | eine Zahl von 100 bis 500 |
| *titel:rechnung* | im Namen oder Dokumenttitel (auch *intitle:*) |
| *pfad:scans* | im Ordner- oder Dateinamen (auch *inurl:*) |
| *text:rechnung* | nur im Inhalt (auch *intext:*) |
| *typ:pdf* | nur diese Art (auch *ext:*, *filetype:*; z. B. *typ:docx*, *typ:bilder*; *typ:ocr* wirkt wie der Filter „OCR“) |
| *ordner:/Scans* | nur in diesem Ordner (auch *site:*) |
| *nach:2025*, *vor:2025-06* | geändert nach bzw. vor einem Jahr, Monat oder Tag (auch *after:*, *before:*) |

*typ:*, *ordner:*, *nach:* und *vor:* gelten statt Art, Ordner und Zeitraum im Filter; über der Liste steht dann „Aus dem Suchfeld: …“.

### Dokumentenarten und Absender

Fundus erkennt beim Lesen, was ein Dokument ist (Art), wozu es gehört (Bereich) und von wem es kommt, und zeigt es in der Liste als Etikett, z. B. „Rechnung · Handwerker · Elektro Schulz“. Arten: Rechnung, Mahnung, Angebot, Vertrag, Versicherung, Kontoauszug, Lohn/Gehalt, Bescheid, Lieferschein, Flugunterlagen, Bordkarte, Reiseunterlagen, Arztbrief, Laborbericht, Handbuch, Abrechnung, Wirtschaftsplan, Protokoll, Einladung, Brief. Bereiche: Hausverwaltung, Handwerker, Gesundheit, Fliegerei, Auto, Steuer, Bank. Die Liste pflegt der Administrator in den Verwaltungseinstellungen → Fundus: umbenennen, Wörter ergänzen, abschalten, eigene Arten und Bereiche anlegen; einem Bereich lassen sich Absender und Ordner zuordnen (was in /WEG liegt, gehört zur Hausverwaltung). Erkannt wird am Kopf des Dokuments (Name, Titel, erste Seite), der Absender am Briefkopf (Firma mit GmbH, AG, Ltd. …, Web-Adresse) oder an der Mail.

| *rechnung apple* | Steht eine Dokumentenart unter den Suchwörtern, kommen ihre Dokumente zuerst, die vom genannten Absender ganz oben – danach alles andere mit den Wörtern |
|---|---|
| *rechnung handwerker* | Art und Bereich unter den Suchwörtern: Rechnungen von Handwerkern zuerst |
| *bereich:hausverwaltung* | nur dieser Bereich (auch *area:*) |
| *art:rechnung*, *von:apple* | nur diese Dokumentenart bzw. nur dieser Absender (auch *typ:*, *absender:*); ohne weitere Wörter: alle, neueste zuerst |

Für schon gelesene Dokumente holt Fundus das im Hintergrund nach („Dokumentenarten erkennen“ in der Fortschrittsanzeige). Übersicht für den Administrator: *occ fundus:status --types*.

### Filter

- Mit dem **Filter** grenzt du nach Art, Ordner, Tag und Zeitraum ein und wählst die Sortierung. **Zeitraum** steht bei den Art-Knöpfen, so wie „Musik & Audio“: Angetippt folgen ihm seine Möglichkeiten – „Letzte 24 h“ (gleich gewählt; die Zahl antippen und eine andere eingeben, die Einheit antippen für Stunden, Tage oder Wochen), „Heute“, „Gestern“, „Diese Woche“ (ab Montag), „Dieser Monat“, „Dieses Jahr“ oder „Von – bis …“, das die beiden Datumsfelder zeigt. Immer nur eines; ein zweiter Tipp auf „Zeitraum“ schaltet ihn aus. Nach dem Eintippen einer Zahl übernimmt „Treffer anzeigen“ sie mit demselben Tipp. Mit **E-Mail** gewählt folgt ihr **Nicht gelesen**: nur die noch ungelesenen Mails – mit „Heute“ die ungelesenen Mails von heute. Eine dort gelesene Mail wird grau und verschwindet aus der Liste, sobald du einen anderen Eintrag öffnest oder sie schließt. Auf der Nextcloud-Seite folgt „Nicht gelesen“ genauso der „E-Mail“ in der Art-Liste. In einem gespeicherten Filter bleibt ein Zeitraum wie „Letzte 24 h“ relativ – er meint die letzten 24 Stunden, wann immer du ihn wählst (auf der Nextcloud-Seite steht er als Hinweis über „Von“, mit × zum Entfernen). Ein **langer Druck auf den Filter-Knopf** setzt den Filter sofort auf den Standard zurück (der Suchbegriff bleibt). Jeder lange Druck zeigt, wann er erreicht ist: Der Knopf pulsiert einmal mit einem goldenen Ring. Der rote Knopf **Zurücksetzen** steht am Ende der Art-Knöpfe, × schließt den Filter – ebenso ein zweiter Tipp auf den Filter-Knopf; das Zahnrad schließt die Einstellungen genauso. Solange einer der beiden offen ist, leuchtet sein Knopf golden, und das Suchfeld ruht. Die Filterpillen über der Liste lassen sich einklappen: Tipp auf die kleine Pille mit der Zahl ganz links – eingeklappt steht nur sie da, ein Tipp klappt die Filter wieder aus (das Gerät merkt es sich). Nach „Zurücksetzen“: neueste zuerst, ohne E-Mail und ohne OCR – oder das, was du mit **„Als Standard speichern“** (unten im Filter) festgelegt hast: Arten, Ordner und Sortierung; das gilt auf allen Geräten und auf der Nextcloud-Seite. **Gespeicherte Filter**: Mit „Speichern unter …“ (unten im Filter) legst du die aktuelle Kombination – Arten, Ordner, Zeitraum, Sortierung, auf Wunsch auch den Suchbegriff – unter einem eigenen Namen ab. Die Namen stehen oben im Filter; ein Tipp stellt alles ein und setzt das Suchfeld auf den gespeicherten Suchbegriff – ohne einen solchen wird es geleert; der passende Name ist golden. Derselbe Name ersetzt den bisherigen; das × an der Pille löscht einen (nach Rückfrage). Auf der Nextcloud-Seite stehen sie in der Auswahl „Gespeicherte Filter“ mit „Speichern unter …“ und „Löschen“; die Liste ist überall dieselbe.
- **Drei Beispiele** liegen zum Start bereit – zum Ausprobieren, Abwandeln (einstellen und unter demselben Namen speichern) oder Löschen; gelöschte kommen nicht wieder: **Good Morning** – die Mails der letzten 24 Stunden, neueste zuerst **Mucke** – nur Musik, als Liste der Interpreten **Favorite Clips** – nur die Clips, die du als Favorit markiert hast
- **Zwei Spalten** (iPad quer, breites Fenster am Computer; das iPhone bleibt einspaltig): links die Liste, rechts das geöffnete Dokument mit seiner Titelzeile. Beide Kopfzeilen sind gleich hoch: auf der Listenseite Konto, Suche und Filter in einer Zeile. Solange du ins Suchfeld tippst, wird es breiter und schiebt Filter und Konto beiseite; nach dem Suchen, wenn die Tastatur zugeht oder – mit der Maus – sobald du sie auf die Liste oder das Dokument bewegst, kommen sie zurück (weitertippen macht das Feld wieder breit). Passt ein langer Suchbegriff dann nicht ins Feld, steht er in der Mitte gekürzt da („Elk Grove … Rundflug“). Die Linie dazwischen lässt sich ziehen; Doppeltipp oder Doppelklick stellt die Aufteilung wie anfangs ein. Die Liste behält ihre Breite, wenn du das Fenster breiter oder schmaler machst – nur wenn für das Dokument zu wenig Platz bleibt, wird sie schmaler. Ganz an den Rand gezogen – oder mit dem Knopf mit den vier Ecken in der Titelzeile – verschwindet die Liste; die Lasche am Rand holt sie zurück. Im Einstellungs-Menü wählst du, ob die Liste **links oder rechts** steht. Die rechte Seite hat kein × und lässt sich nicht wegwischen – das Dokument bleibt, bis du ein anderes öffnest; der Zurück-Pfeil erscheint nur, wo er zu einer Datei zurückführt (Anhang → Mail, Karte → Dokument), und zwar an die Stelle, an der du gelesen hast; nach dem Löschen eines geöffneten Eintrags öffnet sich der nächste. Am Computer wirken ↑/↓ dort, wo der Mauszeiger steht: über der Liste öffnen sie den vorigen/nächsten Eintrag (auch nachdem du in das Dokument geklickt hast), über dem Dokument scrollen sie es – auch wenn der Cursor im Suchfeld des Dokuments steht (dessen Begriffsliste öffnet ein Klick ins Feld oder Tippen); schreibst du gerade in einer Notiz und der Zeiger steht darüber, bewegen sie wie gewohnt die Schreibmarke. Den Titel des Dokuments kannst du auf den Schreibtisch oder in eine andere App ziehen (Chrome und Edge legen die Datei ab, Safari einen Link darauf). Beim nächsten Start öffnet sich, was zuletzt offen war. Drehst du das iPad wieder quer, öffnet sich rechts der Eintrag, der in der Liste golden umrandet ist. Auf iPad und iPhone entscheidet die Lage des Geräts, nicht die Tastatur. Erscheint das iPad quer trotzdem einspaltig: im Einstellungs-Menü lange auf die Versionszeile drücken – die **Messzeilen** zeigen, was das Gerät gemeldet hat; mit „Teilen“ gibst du sie weiter. Einstellungen, Filter und Ordnerwahl öffnen sich nur über der Liste; ein Tipp oder Klick ins Dokument schließt sie – ebenso alles, was rechts geöffnet wird (z. B. „Einstellungen in Nextcloud“) –, und das Dokument lässt sich dabei weiter scrollen. Der Wechsel zwischen einer und zwei Spalten (iPad drehen, Fenster breiter oder schmaler ziehen) gleitet.
- **Wischen:** Ein Finger vom linken Rand nach rechts (am Mac zwei Finger) schließt das Dokument und geht in der Liste einen Schritt zurück – auch in Notizen und Clips.
- **Blättern:** Ist eine Liste länger als der Bildschirm, stehen rechts oben zwei Pfeile untereinander; sie blättern sanft eine Seite nach oben oder unten, auch während unten nachgeladen wird. Erst am wirklichen Anfang oder Ende der Liste wird der jeweilige Pfeil blass – beide bleiben an ihrem Platz. Den oberen Pfeil **halten** bringt dich ganz an den Anfang, den unteren halten ans Ende – jeweils der ganzen Liste auf dem Server.
- **Herunterziehen der Liste** an ihrem Anfang lädt sie neu – am Handy mit dem Finger, am Computer mit zwei Fingern auf dem Trackpad (oder dem Mausrad). Ein Kreis dreht sich, bis die frische Liste da ist.
- **Privatbereich**: Dateien, die nicht jeder sehen soll, der auf deinen Bildschirm schaut. In den persönlichen Einstellungen legst du ein Passwort und die privaten Ordner fest (dort steht auch **Nie ablegen**: Ordner, die in keiner Ablage erscheinen); einzelne Dateien markierst du in ihren Eigenschaften als privat. Fundus zeigt sie erst, wenn du im Filter auf **Privat** mit dem Schloss tippst und das Passwort eingibst. Gesperrt wird mit dem × über der Liste oder von selbst nach einiger Zeit ohne Benutzung. In Nextclouds eigenen Apps bleiben die Dateien sichtbar.
- Ein Tipp auf das **Fundus**-Zeichen oben links (App) schaltet alle Filter aus und leert das Suchfeld.

<a id="fh-list"></a>

## Die Liste

- Antippen öffnet einen Eintrag. Der zuletzt geöffnete hat einen kräftigen **goldenen Rahmen**.
- Cover, Clip-Bild und Datei-Symbol tragen unten rechts einen **Stern** : golden bei Favoriten, leer sonst. Ein Tipp auf den Stern (und knapp daneben) schaltet den Favoriten um; ein Tipp auf das übrige Bild oder den Text öffnet den Eintrag.
- Wählst du im Filter **Favoriten**, klappen zwei Möglichkeiten auf (beide in der Sortierung, die du im Filter gewählt hast):
  - **In Liste ganz oben** (voreingestellt) – deine Favoriten stehen oben, darunter alle anderen.
  - **Nur Favoriten** – die Liste zeigt nur deine Favoriten.
- Einen **Clip, ein Dokument oder einen Ordner löschen**: die Zeile nach links ziehen, auf den roten Mülleimer tippen und mit „Löschen“ bestätigen. Alles landet im Papierkorb von Nextcloud und lässt sich dort wiederherstellen. Ein Ordner lässt sich nur löschen, wenn er leer ist – sonst sagt Fundus das, und er bleibt. Dateien und Ordner, die dir jemand anderes freigegeben hat, und Alben lassen sich nicht wegziehen.

<a id="fh-view"></a>

## Ansehen und bearbeiten

### Notizen, Clips und Programmcode

- Notizen und Clips öffnen sich in **MiniMark**. Mit dem **Stift** bearbeitest du sie, der **Haken** sichert. Beim Bearbeiten ist die Suchzeile erst einmal zu, und die Werkzeugleiste steht so, wie du sie zuletzt gelassen hast (zu Beginn eingeklappt). Am iPhone rückt die Stelle, an der du tippst, über die Tastatur. Am Computer sichert auch **⌘S** bzw. **Strg+S** – auch wenn gerade die Liste oder das Suchfeld den Fokus hat. Hat die Notiz ungespeicherte Änderungen, fragt Fundus jedes Mal, bevor etwas anderes sie ersetzt – ob du in der Liste einen anderen Eintrag wählst (auch mit ↑/↓), einem Link folgst oder sie schließt.
- **Programmdateien** (z. B. .py, .c, .js, .swift, .asm, .bas – rund 190 Sprachen) öffnen sich ebenfalls in MiniMark, mit farbig hervorgehobenem Code. Im Filter findest du sie unter **Code**.
- Unter **Eigenschaften** siehst und änderst du die Tags und weitere Angaben einer Notiz oder eines Clips.

### Im Text suchen

- Die **Lupe** (am Computer auch **⌘F** bzw. **Strg+F**) sucht im geöffneten Text, auch in PDFs und Textdateien. In der Liste springt ⌘F ins Suchfeld.
- Hast du vorher in Fundus gesucht, steht dein Suchbegriff schon im Feld, sonst dein zuletzt gesuchtes Wort. Am Computer steht der Cursor darin: ↩ und ⇧↩ springen gleich zur nächsten bzw. vorigen Stelle.
- Tippst du ins Feld, erscheinen darunter deine zuletzt gesuchten Wörter: antippen übernimmt ein Wort, × entfernt es. Es ist dieselbe Liste wie beim Suchen in MiniMark.
- Die Lupe sucht nach denselben Regeln wie die Fundus-Suche und findet daher gleich viele Stellen.

### Fotos und Videos

- Mit Wischen oder den Pfeilen blätterst du zum nächsten Bild.
- Lädt ein Video nicht – etwa bei schwacher Verbindung –, steht dort „Erneut versuchen“; auch beim nächsten Öffnen lädt Fundus es neu.
- Das **(i)** oben zeigt, wann und wo ein Foto aufgenommen wurde, mit welcher Kamera und welchen Einstellungen; bei Videos Länge und Größe. Es bleibt beim Blättern offen. Schließen: auf das (i) oder den Griff tippen oder das Fenster am Griff nach unten schieben. Auf der Nextcloud-Seite steht das (i) in der Zeile des Fotos.

### PDFs und Office-Dateien

- **PDFs** zoomst du mit zwei Fingern oder per Doppeltipp (der nächste Doppeltipp geht zurück auf Seitenbreite), am Computer mit Strg/⌘ + Mausrad, auf dem Trackpad oder per Doppelklick neben den Text. Text im PDF lässt sich markieren und kopieren: am Computer mit der Maus ziehen (Doppelklick auf ein Wort markiert es), auf iPhone und iPad lange drücken. Unten steht die Seite, die du gerade siehst.
- Zuletzt geöffnete **PDFs** (zusammen bis 300 MB, einzeln bis 150 MB) behält die App auf dem Gerät: Beim nächsten Öffnen sind sie sofort da, auch ohne Netz. Fundus fragt vorher kurz beim Server, ob sich die Datei geändert hat, und lädt sie dann neu. Beim Abmelden werden sie gelöscht.
- Dauert das Laden länger als zwei Sekunden, erscheinen unter dem Ring **Anhalten** und **Abbrechen**. Angehalten bleibt, was schon da ist; **Fortsetzen** lädt bei PDFs nur den Rest. Reißt die Verbindung ab, hält Fundus selbst an („Unterbrochen“) – Fortsetzen macht weiter. Abbrechen schließt die Datei wie Zurück. Anhalten gibt es bei PDFs; bei anderen Dateien nur Abbrechen.
- Ein langes Dokument (PDF, Text, Mail, Markdown) hat rechts oben dieselben zwei Pfeile wie die Liste : ein Tipp blättert eine Seite nach oben oder unten, **Halten** bringt dich ganz an den Anfang bzw. ans Ende. Dieselben Pfeile haben diese Hilfe, die Lizenz und auf der Nextcloud-Seite die Mail, die Liste und das MiniMark-Fenster. Dialoge zum Ausfüllen (Filter, Einstellungen, Erfassen …) haben keine; solange einer offen ist, verschwinden auch die Pfeile der Liste und des Dokuments. Zeigt die Musikliste die Buchstabenleiste, stehen die Pfeile links davon.
- **Word-, Excel- und PowerPoint-Dateien** (auch LibreOffice) öffnen sich in **Nextcloud Office**. Dort liest und bearbeitest du sie; Änderungen werden automatisch gesichert.
- **Jeder Link öffnet sich in der App** – in Clips, Mails, den Details eines Fotos (sein Ort auf der Karte) –, ebenso Dateien, die Fundus nicht selbst zeigen kann, und Ordner (als Nextcloud-Seite). „Zurück“ oder × führt wieder dorthin, wo du warst. Nur zwei Wege verlassen die App: **Im Browser öffnen** im Teilen-Menü und **Fundus in Nextcloud öffnen** im Einstellungs-Menü. Fremde Seiten laufen abgeschottet: Sie kommen nicht an Fundus heran, können es nicht ersetzen und keine Fenster öffnen; geöffnet werden nur Webadressen (keine in einem Link versteckten Skripte). Eine Seite, die sich nicht in andere Seiten einbetten lässt, bleibt leer – dann „Im Browser öffnen“. Seiten ohne Verschlüsselung (http) zeigt die App nicht an.

### „Beste Treffer“ lernt

Bei der Sortierung **Beste Treffer** lernt Fundus aus dem, was du öffnest: Eine Datei, die du oft öffnest, rückt bei jeder passenden Suche nach oben, und Dateien, die du nach bestimmten Suchwörtern geöffnet hast, erscheinen beim nächsten Mal mit diesen Wörtern gemeinsam weiter oben. Es zählt nur, was ein paar Sekunden offen war; alte Gewohnheiten verblassen (nach einem Vierteljahr zählt ein Öffnen nur noch halb). Das ergänzt die übliche Bewertung – Treffer mit deinen Wörtern als **Tag** stehen ganz vorn, dann die mit ihnen im Namen oder Titel – und wirkt unsichtbar auf allen deinen Geräten. „Verlauf löschen“ löscht auch das Gelernte. Andere Sortierungen (neueste, Name …) bleiben unberührt.

### Teilen

Über **Teilen** schickst, sicherst oder druckst du die Datei oder schickst einen Link. „In Nextcloud öffnen“ zeigt die Datei – auch eine Notiz oder einen Clip – in der Dateien-App von Nextcloud, im Fenster des Dokuments; „Zurück“ führt wieder zur Datei. Die Datei liegt schon bereit, wenn das Menü aufgeht – jeder Eintrag wirkt beim ersten Tipp. Auf iPhone und iPad ist das ein einziger Eintrag „Teilen, sichern, drucken …“: Er öffnet Apples Teilen-Fenster mit Mail, AirDrop und „In Dateien sichern“. Daneben steht „Drucken“ als eigener Eintrag: Fundus macht aus einem Clip ein PDF und öffnet damit Apples Teilen-Fenster – dort „Drucken“ wählen. PDFs und Bilder gehen so, wie sie sind, ins Teilen-Fenster. (Eine App vom Home-Bildschirm kann unter iOS nicht selbst drucken, und für Clips bietet Apple das Drucken sonst nicht an.) Sonst enthält der Eintrag **Die Datei** die Auswahl „Senden“ (das Teilen-Fenster des Geräts, wo der Browser es anbietet), „Als Webseite“ (Mails und Clips) und „Speichern“. Am Computer öffnet „Drucken“ gleich den Druckdialog. Unter „Link senden“ wählst du „Öffentlich“ (ohne Anmeldung, nur lesen) oder „Intern“ (mit Nextcloud-Anmeldung). „Öffentlich“ fragt dann, wie lange der Link gelten soll – 1, 2, 7 oder 30 Tage oder ∞ (unbegrenzt; fehlt, wenn der Nextcloud-Admin eine Höchstdauer vorgibt), deine letzte Wahl in Gold. Mit dem Link geht ein Hinweis wie „Gültig für 2 Tage, bis 13.12.2026“ mit, wo das Teilen-Fenster Text weitergibt (Mail, Nachrichten); bei ∞ keiner. Das Datum steht fest am Link: ein späterer Link mit anderer Dauer ändert schon verschickte Links nicht.

<a id="fh-music"></a>

## Musik

Musik (MP3, M4A, FLAC, OGG/Opus) zeigt in der Liste und beim Abspielen ihr Albumcover sowie Titel, Interpret, Album und Jahr. Danach kannst du auch suchen.

### Nach Interpret, Album oder Titel

- Wählst du im Filter **Musik & Audio**, erscheinen dahinter **Interpret** (gleich vorgewählt), **Album** und **Titel**. Deine Suchwörter gelten dann nur dort, und die Liste zeigt nur Musik.
- Es ist immer nur einer der drei aktiv; ein zweiter Tipp schaltet ihn aus. Wählst du „Musik & Audio“ ab, sind alle drei aus.
- Mit „Musik & Audio“ stellt sich die Sortierung auf „Name A–Z“; ändern kannst du sie danach wie immer.
- Bei **Interpret** und **Album** zeigt die Liste Alben als „Interpret · Album“ mit dem Jahr darunter; Stücke ohne Album stehen einzeln darunter.
- Ein Album öffnest du wie einen Ordner: Die Stücke stehen in ihrer Reihenfolge auf dem Album. Zurück bringt dich zu den Alben – auch mit einer Wischgeste (Finger vom linken Rand nach rechts, am Mac zwei Finger nach rechts).
- Die Stücke eines Albums stehen immer zusammen und in ihrer Reihenfolge, auch deine Favoriten; die Alben selbst folgen der gewählten Sortierung.

### Alphabetische Liste und Buchstabenleiste

- Ohne Suchwort ist die Liste alphabetisch: bei Interpret nach Interpret (je Interpret nach Jahr), bei Album nach Albumname, bei Titel nach Titel – mit einer kleinen Überschrift beim ersten Eintrag jedes Buchstabens. Umlaute und Akzente zählen zum Grundbuchstaben (Ä bei A).
- Rechts steht eine Leiste A–Z (und # für Ziffern und Zeichen): Goldene Buchstaben kommen in der Liste vor, Punkte nicht. Tippe einen Buchstaben an oder fahr an der Leiste entlang – die Liste springt zum ersten passenden Eintrag. Beim Scrollen ist der aktuelle Buchstabe gold hinterlegt.
- Auch hier blättern die zwei Pfeile rechts oben an der Liste seitenweise (siehe oben).
- In zwei Spalten bleibt der große Player offen, während du links in anderen Listen stöberst. Ein Tipp in den Player (nicht auf einen Knopf) holt die Liste zurück, aus der er spielt – wie in einer Spalte das Cover in der Musikleiste.
- Schließt du den Player oder gehst aus einem Album zurück, ist das Stück markiert, das gerade spielt (bzw. sein Album), und die Liste zeigt es. Leerst du das Suchfeld nach einer Suche, bleibt die Liste beim Eintrag stehen, den du gerade oben siehst.

### Favoriten

- Der Stern am Cover ist golden bei Favoriten; bei einem Album voll, wenn alle Stücke Favoriten sind, halb, wenn es nur einige sind.
- Ein ganzes Album wird Favorit mit dem Stern hinter „… Titel“ (geöffnetes Album) oder mit dem Stern am Albumcover in der Liste. Sind schon alle Stücke Favoriten, nimmt derselbe Stern alle wieder heraus.
- Im großen Player schaltest du den Favoriten mit dem Stern am Cover um. In der Musikleiste unten zeigt der Stern nur an.

### Der Player

- Über dem Cover steht, der wievielte Titel der Liste spielt, z. B. „4 von 12“. Unter Album und Jahr stehen Format und Bitrate (z. B. „AAC · 256 kbit/s“, der Durchschnitt aus Dateigröße und Spieldauer).
- Die Knöpfe mit der „15“ springen 15 Sekunden zurück oder vor. Die kleinen goldenen Balken bewegen sich, solange Musik spielt.
- Ist ein Titel zu Ende, startet der nächste Musiktitel der Liste von selbst (Fotos und Videos dazwischen werden übersprungen).
- Der Knopf rechts schaltet **Wiederholen**: aus (grau), die ganze Liste (gold mit Punkt), dieser Titel (gold mit „1“) oder **Zufällig** (gold mit gekreuzten Pfeilen) – jedes Stück einmal in zufälliger Reihenfolge, dann eine neue Runde; ⏮ geht den Weg zurück. Wischen und Pfeiltasten folgen dem Knopf.
- Der Stern daneben spielt nur die Favoriten der Liste (gold = an; blass, wenn die Liste keine hat).
- Der Lautstärke-Knopf öffnet einen Regler: ganz unten ist stumm, das × am Fuß schaltet sofort stumm. Er schließt sich nach 5 Sekunden; die Lautstärke gilt für alle Titel. Auf iPhone und iPad schaltet der Knopf nur stumm – dort regeln die Tasten am Gerät die Lautstärke.
- Quer gehalten steht das Cover links und der Player rechts. Die Titelleiste blendet sich nach 10 Sekunden aus; ein Tipp in den Player (nicht auf einen Knopf oder das Cover) oder die Maus holt sie zurück.
- Mit Trackpad oder Magic Mouse blättert ein Wischen genau einen Titel weiter. Auf dem Sperrbildschirm und im Kontrollzentrum springen ⏮ und ⏭ zum vorigen und nächsten Titel.

### Weiterhören beim Suchen

- Musik spielt weiter, wenn du den Player schließt und neu suchst. Unten erscheint eine Leiste mit ⏮, Start/Pause und ⏭; das graue × hält die Musik an und blendet die Leiste aus.
- Ein Tipp aufs Cover der Leiste bringt dich zum Player zurück; schließt du ihn, siehst du das Album. Wählst du dort ein anderes Stück, spielt es sofort.
- Fundus spielt Musik immer auf dem Gerät selbst; an AirPlay-Lautsprecher gibt es sie nicht weiter.

### Albumcover aus dem Internet

- Hat nur ein Stück eines Albums ein Cover, zeigen die anderen Stücke im selben Ordner dieses mit.
- Hat kein Stück ein Cover, kann Fundus eines holen: Schalte in den persönlichen Einstellungen von Nextcloud unter „Fundus“ **Albumcover aus dem Internet** ein (in der App: Einstellungs-Menü → **Einstellungen in Nextcloud**). Fundus sucht dann im Hintergrund nach Albumname und Interpret – zuerst bei Deezer, dann bei Apple (iTunes), zuletzt bei MusicBrainz (sonst wird nichts übermittelt) – und nimmt nur eindeutige Treffer. Deine Dateien bleiben unverändert.
- Sampler („Various“, „VA“, „Diverse“ u. Ä. oder Alben mit vielen verschiedenen Interpreten) sucht es nur nach dem Albumtitel; Zusätze wie „CD 1“ oder „(Remastered)“ lässt es zuerst weg. Findet es nichts, sucht es ein zweites Mal unschärfer (Interpret und Albumname als freier Suchbegriff, nur ein eindeutiger Treffer). Verstümmelte Namen („Ã¼“ statt „ü“) repariert es für die Suche.
- Unter dem Schalter steht, wie viele Cover geladen sind, wie viele Alben **ohne Treffer** blieben und wie viele noch offen sind. Während der Suche zeigt der Fortschrittsbalken oben eine Zeile „Albumcover-Suche“.
- Ein Tipp auf „ohne Treffer“ zeigt diese Alben, jeweils mit der nächsten Antwort der Dienste (z. B. „Apple: Interpret · Titel“). Passt sie, übernimmt **Übernehmen** das Bild (etwa eine Sekunde je Album). **Neu suchen** fragt sofort noch einmal (z. B. nach korrigierten Tags), **Ausschließen** (zweimal tippen) nimmt ein Album aus der Suche; unter „ausgeschlossen“ holst du es zurück. **Alle neu suchen** nimmt alle Alben ohne Treffer auf einmal wieder auf; sie zählen dann als offen und werden in den nächsten Minuten neu abgefragt.
- Antwortet bei einem Album dreimal kein Dienst, zählt es als „ohne Treffer“. Wird die Suche verbessert, kommen solche Alben von selbst noch einmal dran.

<a id="fh-collect"></a>

## Erfassen

Der Knopf **+** öffnet „Erfassen“. Wähle, was du sichern möchtest:

- **Notiz**: freier Text.
- **Link**: eine Webadresse. Fundus sichert den Text der Seite mit.
- **Clip**: eine Webseite mit Text und Bildern, auch nur ein markierter Ausschnitt. Unter der Überschrift steht der Link zur Webseite. Ist die Adresse ein PDF, sichert Fundus das PDF selbst als Dokument; die Suche findet seinen Text. Hervorgehobene Zitate kommen fett in den Clip – über Fundus+ erfasst auch in ihrer Farbe auf der Seite. Eingebettete Inhalte, die erst nach Zustimmung laden (z. B. ein YouTube-Video oder ein Instagram-Beitrag), stehen als kurzer Hinweis mit Link zum Original darin.
- **Dokument**: Markdown, Word, PDF oder HTML, als Original oder umgewandelt in einen Clip.
- Am Computer kannst du Dateien, einen Link oder Text auch einfach auf das Fundus-Fenster **ziehen**: Bilder landen bei „Fotos“, andere Dateien bei „Dokument“, ein Link bei „Link“, Text bei „Notiz“ (gleich in die Notiz, mit seiner Formatierung). Ist der Dialog schon mit dieser Art offen, kommt es dazu.
- **Fotos**: mit Datum und, wenn bekannt, dem Aufnahmeort.

Du wählst einen Ordner – aus der Liste unter dem Feld (wie beim Suchfeld: ein neuer Ordner ganz oben, darunter alle zuletzt benutzten; beim Tippen nur die passenden und dazu vorhandene Ordner gleichen Namens – die haben kein ×, weil sie noch nicht im Verlauf stehen; × entfernt einen, „Verlauf löschen“ alle) oder mit dem Ordner-Knopf rechts im Feld, der im Ordner beginnt, der schon im Feld steht – und kannst Titel und Tags vergeben. Neue Notizen und Clips sind nach wenigen Sekunden auffindbar.

<a id="fh-plus"></a>

## Fundus+: Webseiten direkt erfassen

Mit Fundus+ landet die Seite, die du gerade liest, mit einem Klick in Fundus – auch Artikel, für die du angemeldet bist. Die Einrichtung findest du unter **„Fundus+“ verwalten** (App: Konto-Blatt, Puzzle-Symbol ; Nextcloud-Seite: Menü). Richte nur ein, was du brauchst:

- Oben im Erfassen-Dialog steht, in welches Konto der Clip geht: „Angemeldet bei … als …“. Fundus meldet sich still nur als das Konto wieder an, das in diesem Browser zuletzt angemeldet war – nie als jemand anderes.
- Kommt beim Erfassen „Erfassen fehlgeschlagen – ist ein Werbeblocker aktiv?“: Ein Werbeblocker (z. B. uBlock Origin Lite) hat das Speichern angehalten. Schalte ihn für die Seite deiner Nextcloud aus – in Safari über das Symbol links in der Adresszeile, beim Blocker die Filterung auf „Keine Filterung“.
- **Lesezeichen am Computer** (Safari und andere Browser): den Knopf „Fundus+“ in die Lesezeichenleiste ziehen. Auf einer Seite, die du sichern möchtest, einfach anklicken. Chrome zeigt bei solchen Lesezeichen kein eigenes Symbol (es übernimmt Symbole nur noch für normale Webadressen). Hinter dem Erfassen-Dialog ist die Fundus-Seite abgedunkelt (gilt auch für das Teilen-Menü).
- **iOS-Kurzbefehl auf iPhone und iPad**:
  - In „Fundus+“ verwalten die Serveradresse kopieren, dann den Kurzbefehl laden und hinzufügen. Er fragt nach der Adresse deiner Nextcloud: hier einsetzen.
  - Einmal einschalten: Einstellungen → Apps → Kurzbefehle → Erweitert → „Ausführen von Skripten erlauben“ und „Teilen großer Datenmengen erlauben“.
  - Danach steht „Fundus+“ im Teilen-Menü von Safari.
  - Bringt ein Fundus-Update einen neuen Kurzbefehl, den alten „Fundus+“ eventuell zuerst in der Kurzbefehle-App löschen und den neuen wie oben hinzufügen.
- **Android**: kein eigener Helfer nötig. Sobald die Fundus-App installiert ist, steht „Fundus“ im Teilen-Menü jeder App.

<a id="fh-ocr"></a>

## Gescannte PDFs (OCR)

Gescannte PDFs (Bilder ohne Text) findet die Suche zunächst nur nach Namen und Ordnern. Mit der **Texterkennung** bekommen sie im Hintergrund eine unsichtbare Textschicht und sind danach mit ihrem Inhalt auffindbar.

### Einschalten

- Ein Administrator schaltet die Texterkennung in den Nextcloud-Verwaltungseinstellungen unter „Fundus“ ein.
- Welche deiner PDFs erkannt werden, legst du selbst fest: in den persönlichen Einstellungen von Nextcloud unter „Fundus“ – ein Schalter, die Ordner, in denen erkannt wird (Standard: alle), und Ordner, die ausgelassen werden (z. B. /Musik). Mehrere Ordner trennst du mit ; oder ,.
- Dort schaltest du auch **Kleine Scans vergrößern** ein (genauer bei Handyfotos, aber langsamer; anfangs aus).

### Was passiert

- Die Datei wird ersetzt; das Original liegt im Versionsverlauf der Datei in Nextcloud. Die erkannte Fassung bekommt das Datum des Originals plus eine Minute – so rutscht das PDF nicht unter die neuesten Dateien.
- Das dauert je Seite einige Sekunden. Solange PDFs warten, zeigt der Fortschrittsbalken oben eine Zeile „OCR-Erkennung“ mit deinen PDFs und dem Tempo („… pro Stunde“).
- Haben mehrere Benutzer PDFs in der Warteschlange, kommen sie **abwechselnd** dran, jeweils die neuesten PDFs zuerst. Ein neues PDF muss also nicht warten, bis die Tausenden eines anderen erkannt sind.
- Erkannte PDFs tragen in der Liste ein **OCR**. Im Filter zeigt „OCR“ nur diese PDFs. Ist „OCR“ eingeschaltet, gibt es bei der Sortierung zusätzlich **Zuletzt erkannt**: die zuletzt umgewandelten PDFs zuerst.
- Im PDF-Viewer der App legt der Knopf **OCR** links neben der Lupe den erkannten Text sichtbar über den Scan – so siehst du, wie gut die Erkennung war. Zeigst du darauf, nennt er das Datum.

### Wenn es nicht klappt

- Ist die Erkennung fehlgeschlagen, steht in der Liste ein rotes **OCR** mit „fehlgeschlagen“; zeigst du darauf, erscheint der Grund. Die Datei bleibt unverändert, die übrigen PDFs laufen weiter.
- Sah das Ergebnis nicht stimmig aus (fast leer, andere Seitenzahl, unlesbar – kleiner als das Original ist dagegen normal), liegt es zum Ansehen neben der Datei: aus „Scan.pdf“ wird „Scan.ocrmypdf\_error.pdf“. Es verschwindet, sobald das PDF später erkannt wird.
- Sehr große PDFs (etwa ganze Zeitschriften-Scans), die Fundus' PDF-Leser nicht öffnen kann, prüft und durchsucht Fundus über den erkannten Text, den der Texterkennungs-Dienst mitliefert. PDFs mit beschädigten Bildern oder ungewöhnlichem Aufbau lässt der Dienst erst reparieren und versucht es dann noch einmal. Die „…ocrmypdf\_error.pdf“-Dateien erscheinen nicht in Liste und Suche – sie liegen nur zum Ansehen im Ordner.
- Findet Fundus das Original nach dem Ersetzen nicht im Versionsverlauf, legt es das Original zurück, markiert nur dieses PDF als fehlgeschlagen und macht weiter. Für alle hält die Erkennung erst an, wenn das dreimal hintereinander passiert, wenn das Zurücklegen scheitert oder wenn das Speichern scheitert – mit Hinweis in den Verwaltungseinstellungen. Dort stehen auch alle fehlgeschlagenen PDFs mit Datum, Grund und Link zum Ordner. „Fehlgeschlagene erneut versuchen“ stellt sie wieder an und schaltet eine angehaltene Texterkennung gleich wieder ein.

<a id="fh-mail"></a>

## E-Mail-Konten

Fundus durchsucht auf Wunsch auch deine Mails – Postfächer bei GMX, web.de, T-Online, Gmail, iCloud oder einem eigenen Mailserver (IMAP). Die Mails bleiben auf dem Mailserver; Fundus legt nur einen Suchindex an.

### Einrichten

- Ein Administrator erlaubt E-Mail-Konten in den Nextcloud-Verwaltungseinstellungen unter „Fundus“. Schaltet er E-Mail aus, entfernt Fundus alle Mails aus dem Index – die Postfächer bleiben unberührt, die Konten bleiben eingerichtet.
- Du richtest dein Konto in den persönlichen Einstellungen von Nextcloud unter „Fundus“ ein: **Konto hinzufügen**, IMAP-Server, Benutzername und Passwort eintragen, dann **Ordnerliste abrufen**. Fundus zeigt deine Ordner; Posteingang und Gesendet sind vorgewählt. **Speichern**.
- Für Gmail und iCloud brauchst du ein App-Passwort (beim Anbieter erzeugen). Konten von Microsoft (Outlook.com, Office 365) gehen noch nicht.
- Das Passwort wird verschlüsselt gespeichert und nie wieder angezeigt.

### Indizieren

- Fundus liest im Hintergrund Absender, Empfänger, Betreff, Datum und Text jeder Mail – ohne Anhänge; nur deren Namen lassen sich suchen. Die neuesten Mails kommen zuerst. Als Datum gilt – wie im Mailprogramm – die Ankunft auf dem Mailserver, nicht das Datum, das der Absender in die Mail schreibt; danach richten sich Reihenfolge und Zeitraum-Filter.
- Bei großen Postfächern dauert der erste Durchlauf eine Weile; der Fortschrittsbalken zeigt eine Zeile „E-Mail“, die Einstellungen zeigen den Stand je Konto. Danach holt Fundus alle 5 Minuten neue Mails, die neuesten immer zuerst.
- Wird auf dem Server der Speicher knapp, steht über dem Fortschritt eine rote Zeile „Der Zwischenspeicher des Servers ist fast voll …“. Ist er ganz voll, pausieren E-Mail und Texterkennung und machen von selbst weiter, sobald wieder Platz ist. Admins bekommen dazu eine Nextcloud-Benachrichtigung.
- Löschst du eine Mail im Mailprogramm, verschwindet sie auch aus Fundus. Öffnest du eine Mail in Fundus, gilt sie auch auf dem Mailserver als gelesen – wie in einem Mailprogramm. Noch ungelesene Mails tragen in der Liste einen kleinen orangen Punkt rechts oben in der Karte; er verschwindet, sobald du die Mail öffnest. Liest du sie in einem anderen Mailprogramm, verschwindet er beim nächsten Abgleich. Sonst ändert Fundus am Mailserver nur etwas, wenn du eine Mail löschst oder in den Spam-Ordner schiebst. Im Filter „Nicht gelesen“ lässt sich eine Mail, die du gerade liest, nicht wegwischen (weder Löschen noch Spam), bis sie aus der Liste verschwunden ist – dann in „E-Mail“ ohne „Nicht gelesen“ löschen.
- Ein Konto entfernen nimmt alle seine Mails aus dem Index.
- **Nur Mails der letzten … Tage** (je Konto, im Formular des Kontos; × setzt auf „alle“ zurück): z. B. 365 – ältere Mails holt Fundus nicht ab, schon erfasste verlassen den Index beim nächsten Mail-Abruf. Leer: alle Mails.

### Suchen und lesen

- Mails erscheinen in den Suchergebnissen zwischen deinen Dateien, mit Absender, Konto und Ordner. Alle Suchregeln gelten, z. B. *rechnung nach:2025*.
- Bei „Alle“ zeigt die Liste Mails und Dateien zusammen, die neuesten zuerst. Wähle im Filter **E-Mail**, um nur Mails zu sehen.
- In der Liste zeigt eine umrandete Büroklammer am Ende der Zeile (wie „OCR“ bei PDFs), dass eine Mail Anhänge hat. Wählst du im Filter „E-Mail“, steht die Liste auf „Neueste zuerst“. Jeder Filter-Knopf (außer „Alle“ und „Dateinamen“) hat drei Zustände: einmal tippen zeigt nur diese Art, noch einmal tippen **blendet sie aus** (Knopf durchgestrichen mit geschlossenem Auge, oben z. B. „ohne E-Mail“; auf der Nextcloud-Seite ein Strich im Kästchen), ein drittes Mal schaltet den Filter aus. Mehrere Arten lassen sich zugleich ausblenden. Löschst du eine Mail im Mailprogramm, verschwindet sie beim nächsten Abgleich (alle 5 Minuten) aus Fundus – auch wenn das Programm sie nur als gelöscht markiert. Landet sie im Papierkorb und ist dieser Ordner ausgewählt, steht sie dort. Antippen holt die Mail frisch vom Mailserver: Kopf, Text und Anhänge. Ein Tipp auf einen Anhang öffnet PDFs und Bilder im Fundus-Viewer (in der App mit Suche und Zoom; „Zurück“ führt wieder zur Mail; auf der Nextcloud-Seite im Mail-Fenster mit „Zurück zur Mail“), alles andere lädt der Browser herunter (er wird dafür frisch vom Mailserver geholt). HTML-Mails werden abgeschottet angezeigt – ohne Programme und ohne nachgeladene Bilder, damit der Absender nicht erfährt, dass du sie geöffnet hast. Ist eine Mail breiter als das Fenster, wird sie passend verkleinert. Bilder, die in der Mail selbst stecken, erscheinen sofort. Bilder aus dem Internet lädt der Knopf **Bilder aus dem Internet laden** – oder gleich beim Öffnen, wenn du das in den persönlichen Einstellungen unter „Fundus“ einschaltest. Fundus holt sie über deinen Server: Der Absender erfährt dann, dass du die Mail geöffnet hast, aber nicht dein Gerät oder deinen Ort. Links öffnen in Fundus – in der HTML- und in der Text-Ansicht; in den Browser bringt sie nur „Im Browser öffnen“ im Teilen-Menü. Der Teilen-Knopf (App: oben im Viewer, Nextcloud-Seite: im Mail-Fenster und in der Liste) bietet für eine Mail **Drucken**, **Auf diesem Gerät sichern** und – wo das Gerät es kann – **Als Webseite senden**: die Mail so, wie sie gerade zu sehen ist (HTML oder Text), mit Kopf. Für einen geöffneten Anhang: senden, sichern, drucken. Mit **HTML | Text** schaltest du um; nach einer Suche erscheint zuerst der Text mit markierten Suchwörtern. Die Suchwörter sind in beiden Ansichten und im Kopf (Betreff, Absender, Empfänger) markiert, und die Suchleiste oben springt von Stelle zu Stelle – beginnend im Kopf. Welche Ansicht eine Mail zuerst zeigt, stellst du in den persönlichen Einstellungen unter „Fundus“ ein: so wie eben beschrieben, immer HTML oder immer Text. Auch eine Mail, die nur als HTML kam, hat eine Text-Ansicht (Fundus macht den Text daraus, Links mit ihrer Adresse).
- Eine **Mail löschen**: Schalte in den persönlichen Einstellungen unter „Fundus“ **Mails in der Fundus-Liste löschen erlauben** ein. Dann ziehst du eine Mail in der Liste nach links und tippst auf den roten Mülleimer – wie bei einem Clip. Sie kommt in den Papierkorb des Mailservers (lässt sich dort im Mailprogramm wiederherstellen) und verschwindet sofort aus Fundus. Endgültig löscht Fundus nie: Liegt die Mail schon im Papierkorb oder hat der Mailserver keinen, bleibt sie, und Fundus sagt es dir. **In den Spam-Ordner**: Wähle beim Konto in den persönlichen Einstellungen unter „Fundus“ einen **Spam-Ordner** („Ordnerliste abrufen“ zeigt alle Ordner; den Spam-Ordner des Mailservers schlägt Fundus vor). Dann ziehst du eine Mail in der Liste nach rechts und tippst auf den orangen Knopf mit dem Schild – die Mail wandert auf dem Mailserver in diesen Ordner und verschwindet aus der Liste. Schiebst du eine geöffnete Aktion zurück, bleibt die Karte in der Mitte stehen – zur anderen Aktion geht es erst mit einem neuen Wischen. Das geht auch ohne die Erlaubnis zum Löschen.
- Auch Mails kannst du mit dem Stern zu Favoriten machen.
- Der **Kopf einer Mail** (Absender, Empfänger, Kopie, Konto) lässt sich mit dem Pfeil neben dem Betreff – oder einem Tipp auf den Betreff – einklappen. Eingeklappt bleibt eine kurze Zeile mit Absender und Datum. Fundus merkt sich die Wahl für alle Mails. Steht ein Suchwort im eingeklappten Kopf, klappt er von selbst auf.

<a id="fh-settings"></a>

## Einstellungen

- **Sprache**: Deutsch, Englisch oder automatisch (Einstellungs-Menü der App, Menü der Nextcloud-Seite). In der App stehen dafür Symbole: ein „A“ im Kreispfeil für automatisch, die deutsche und die britische Flagge. Vor dem Umschalten fragt Fundus nach, denn es startet dafür neu.
- **Thema** (Einstellungs-Menü der App): automatisch wie das Gerät (halb gefüllter Kreis), immer hell (Sonne) oder immer dunkel (Mond). Gilt sofort und nur auf diesem Gerät. MiniMark folgt weiter der Einstellung des Geräts.
- **Einstellungs-Menü der App (Zahnrad oben links)**: oben drei Symbole – Puzzle für „Fundus+“ verwalten, Fragezeichen für die Hilfe, Tür mit Pfeil (rot) zum Abmelden. Kurz verweilen oder lange drücken zeigt den Namen.
- **Zoom** (nur iPhone und iPad, Einstellungs-Menü): − und + machen Fundus kleiner oder größer (75 bis 150 %), ein Tipp auf die Prozentzahl setzt auf 100 % zurück. Das Gerät merkt es sich. Am Computer zoomt der Browser mit ⌘+ und ⌘− (Strg+ / Strg−), ⌘0 setzt zurück. Mit Maus oder Trackpad (Zusammenziehen, Strg/⌘ + Mausrad) zoomt die App nicht mehr – nur PDFs, Bilder und Notizen im Viewer zoomen ihren Inhalt. Über einer fremden Webseite im Viewer kann Fundus das nicht verhindern; Auseinanderziehen stellt die Ansicht wieder normal. Safaris „Intelligentes Zoomen“ (Doppeltipp mit einem Finger auf der Magic Mouse) kann eine Seite nicht verhindern: Ein zweiter Doppeltipp macht es rückgängig; ausschalten lässt es sich in den Systemeinstellungen → Maus → „Intelligentes Zoomen“.
- Die übrigen Einstellungen stehen in den persönlichen Einstellungen von Nextcloud unter „Fundus“: Ortsnamen, Albumcover, E-Mail-Konten und Texterkennung. In der App führt das Einstellungs-Menü mit **Einstellungen in Nextcloud** dorthin, auf der Nextcloud-Seite das Menü mit **Einstellungen**.
- **Ortsnamen**: Bei Fotos, die nur Koordinaten haben, schlägt Fundus den Ort nach. Dabei werden nur die Koordinaten verschickt. Standard ist aus.
- **Albumcover aus dem Internet**: siehe [Musik](#fh-music).
- Ortsnamen und Albumcover gibt es nur, wenn ein Administrator sie in den Nextcloud-Verwaltungseinstellungen unter „Fundus“ erlaubt; sonst sind die Schalter ausgegraut („Vom Administrator abgeschaltet“).
- Auf der Nextcloud-Seite: **Ausnahmen** legen fest, welche Dateien und Ordner Fundus nicht einliest. **Dateien neu einlesen** bringt die Suche auf den neuesten Stand.
- Persönliche Einstellungen von Nextcloud → „Fundus“: deine Texterkennung (siehe [Gescannte PDFs](#fh-ocr)) und deine [E-Mail-Konten](#fh-mail).

<a id="fh-keys"></a>

## Tasten am Computer

| Taste | Wirkung |
|---|---|
| **↑ ↓** | in der Liste den goldenen Rahmen bewegen; bei zwei Spalten dort, wo der Mauszeiger steht: Liste oder Dokument |
| **Enter** | den markierten Eintrag öffnen |
| **↑ ↓, Bild ↑ ↓** | in einer geöffneten Notiz oder einem Clip scrollen |
| **Esc** | zurück zur Liste |
| **← →** | bei Fotos, Videos und Musik blättern |
| **Leertaste** | ein Video oder Musik starten oder anhalten |
| **Medientasten** | bei einem Video oder einer Tondatei: Start/Pause; ⏮ an den Anfang, nochmal: voriger Eintrag; ⏭ nächster Eintrag (bei Fotos ohne Wirkung) |
| **⌘F / Strg+F** | in der Liste: ins Suchfeld; in einer Datei: im Text suchen |
| **⌘P / Strg+P** | die geöffnete Datei drucken – der Druckdialog kommt sofort (PDF, Bild, Mail; ein Clip wird erst vorbereitet) |

<a id="fh-install"></a>

## Installieren

### Die Fundus-App

Öffne Fundus auf deiner Nextcloud-Seite und wähle im Menü (☰) **„Fundus im Browser öffnen/installieren“**. Beim ersten Mal meldest du dich einmalig mit Passwort und Bestätigungscode an, danach bleibt Fundus angemeldet. Dann installierst du die Seite als App:

- **iPhone und iPad** (Safari): Teilen-Knopf → „Zum Home-Bildschirm“.
- **Android** (Chrome): Chrome-Menü (⋮) → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **Mac** (Safari): Menü „Ablage“ → „Zum Dock hinzufügen“.
- **Computer mit Chrome oder Edge** (Linux, macOS, Windows): Installations-Symbol rechts in der Adressleiste oder Menü → „Streamen, speichern und teilen“ → „Seite als App installieren“.

Die Helfer zum Erfassen findest du unter [Fundus+](#fh-plus).

<a id="fh-good"></a>

## Gut zu wissen

- Neue Dateien liest Fundus im Hintergrund ein; das dauert bis zu einige Minuten. Neue Notizen und Clips sind schon nach wenigen Sekunden auffindbar.
- Bei sehr langen Texten liest Fundus nur den Anfang (etwa eine Million Zeichen) in die Suche ein.
- Fundus zeigt nur Dateien, auf die du Zugriff hast. Deine Dateien und die Suche bleiben auf deinem Nextcloud-Server.
- Alle Schalter – Sterne, Sprache, Ortsnamen, Albumcover, Bearbeiten – zeigen die Änderung sofort. Lehnt der Server sie ab, springt die Anzeige zurück.
