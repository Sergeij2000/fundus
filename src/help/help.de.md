# Fundus – Hilfe

Fundus findet alles in deiner Nextcloud: Dokumente, Fotos, Musik, Notizen und auf Wunsch auch deine E-Mails. Gesucht wird nicht nur im Namen, sondern auch im Inhalt. Deine Dateien bleiben dabei, wo sie sind.

## Fundus einrichten {#fh-setup}

Vom App-Store bis zur ersten Suche. Die Schritte 1 bis 5 macht der **Administrator** einmal. Ab Schritt 6 richtet **jeder Benutzer** seinen Fundus selbst ein. Ist bei dir schon alles eingerichtet, lies bei [Der erste Blick](#fh-what) weiter.

### Schritt 1: Fundus installieren

In Nextcloud oben rechts auf das Profilbild → **Apps**, nach „Fundus“ suchen und **Herunterladen und aktivieren** wählen. Danach steht das Fundus-Symbol oben in der Leiste.

Fundus läuft sofort und braucht keine weiteren Programme.

### Schritt 2: Der erste Start

Beim ersten Öffnen ist die Liste noch leer. Fundus liest alle Dateien mit dem nächsten Hintergrundlauf von Nextcloud ein: zuerst die Namen, dann die Inhalte, die neuesten zuerst. Du musst nichts anstoßen und kannst das Fenster schließen. Später hinzugekommene Dateien findest du sofort unter ihrem Namen, auch wenn sie vom Computer synchronisiert wurden. Ihr Inhalt folgt mit dem nächsten Hintergrundlauf.

![Fundus direkt nach der Installation](setup-start 75%)

> **Es passiert nichts?** Die Hintergrundaufgaben von Nextcloud sollten auf **Cron** stehen (Verwaltung → Grundeinstellungen). Mit „AJAX“ arbeitet Fundus nur weiter, solange jemand Nextcloud im Browser benutzt.

### Schritt 3: Vorlagen für die Ablageordner auswählen und anpassen (freiwillig) {#fh-setup-template}

Fundus ordnet Dokumente in Ablageordner ein, zum Beispiel „1 Finanzen & Banken“ oder „4 Arbeit & Steuern“. Dafür bringt es Vorlagen mit. **Privatperson** und **Firma** stehen allen Benutzern sofort zur Verfügung. Welche er nimmt, wählt jeder in [Schritt 6](#fh-setup-filing) selbst.

Du musst hier also nichts tun. Für Schulen und Universitäten gibt es fünf weitere Vorlagen, und du kannst eigene anlegen. Alles dazu steht unter Verwaltung → **Fundus**.

**Vorlagen anbieten** legt fest, welche Vorlagen die Benutzer zur Auswahl haben:

![Vorlagen anbieten](setup-templates 60%)

- Ein Haken bei **Anbieten** macht die Vorlage für Benutzer sichtbar.
- **Für wen** beschränkt sie auf Gruppen aus der Benutzerverwaltung von Nextcloud. Ohne Gruppe gilt sie für alle Benutzer. Wer in mehreren Gruppen ist, sieht alle Vorlagen dieser Gruppen.
- Das Auswahlfeld darunter bestimmt, welche Vorlage Benutzer vorfinden, die noch keine gewählt haben.

**Vorlage bearbeiten** zeigt die Vorlage, die du im Auswahlfeld wählst:

![Vorlage bearbeiten](setup-template-done 60%)

- Namen, Register und Regeln lassen sich ändern. Jede Änderung ist gleich gespeichert.
- **Neue Vorlage …** legt eine eigene an, leer oder als Kopie einer vorhandenen. Die Benutzer sehen sie erst, wenn du sie oben anhakst.
- Mitgelieferte Ordnernamen und Suchwörter richten sich nach der Sprache des Benutzers, deutsch oder englisch. Ein englisches Konto findet also englische Dokumente. Was du selbst einträgst, bekommen alle so, wie du es schreibst. Schon übernommene Ablageordner bleiben, wie sie sind.
- **Zurück zum Original …** unter der Liste macht deine Änderungen an einer mitgelieferten Vorlage rückgängig. Vorher kannst du die Vorlage als Datei sichern.
- Bringt ein Update eine mitgelieferte Vorlage in neuer Fassung mit, bleibt deine geänderte bestehen. Über der Liste steht dann ein Hinweis mit dem Knopf **Neue Fassung übernehmen …**.
- Eigene Vorlagen kannst du unter der Liste umbenennen und löschen.

Ablageordner, die Benutzer schon angelegt haben, bleiben bei alldem unverändert.

**Dokumenten-Ablage** gilt für alle Benutzer und alle Vorlagen: wo Fundus nach Wörtern sucht, welche Ordner es nie ablegt und welche Mailadressen eure eigenen sind.

### Schritt 4: Texterkennung und Video-Vorschaubilder einrichten {#fh-setup-ocr}

Fundus arbeitet auch ohne diesen Schritt. Er bringt zwei Dinge dazu:

| Dateien | Ohne | Mit |
|---|---|---|
| Gescannte PDFs | nur über den Namen zu finden | auch über den Inhalt zu finden |
| Videos | ein Symbol in der Liste | ein Vorschaubild in der Liste |

Der App-Store darf keine Programme auf dem Server installieren. Darum zeigt Fundus dir auf derselben Verwaltungsseite unter **Erfassen** einen fertigen Befehl:

![Der Befehl auf der Verwaltungsseite, hier für eine normale Installation](setup-ocr 65%)

Fundus erkennt, wie deine Nextcloud installiert ist, und setzt die passenden Pfade selbst ein. Dein Befehl sieht deshalb wahrscheinlich anders aus als im Bild.

**Nextcloud als Snap:**

![Der Befehl für Nextcloud als Snap](setup-ocr-snap 65%)

**Nextcloud in Docker, auch All-in-One (AIO):**

![Der Befehl für Nextcloud in Docker](setup-ocr-docker 65%)

> **Wichtig:** Kopiere den Befehl immer von deiner eigenen Verwaltungsseite, nicht aus dieser Hilfe. Nur dort stimmen die Pfade.

So gehst du vor:

1. Auf **Kopieren** klicken.
2. Auf dem Server ein Terminal öffnen, den Befehl einfügen und Enter drücken. Bei Docker und AIO auf dem Server selbst, nicht im Container.
3. Warten, bis „Nextcloud knows the service now“ erscheint. Das dauert ein paar Minuten.
4. Die Verwaltungsseite neu laden und **OCR-Erkennung für alle Nutzer** einschalten.
5. Die **Sprachen** ankreuzen, die in deinen Dokumenten vorkommen.

![Die Texterkennung ist eingeschaltet](setup-ocr-on 65%)

> **So etwas noch nie gemacht?** Der [Schnellstart](https://github.com/Sergeij2000/fundus/blob/main/docs/QUICKSTART.de.md#ocr) im Internet erklärt jeden Handgriff, auch wie du dich mit dem Server verbindest. Ein Testscan zum Ausprobieren ist dabei.

> **Kein Debian oder Ubuntu?** Der erste Teil des Befehls (`apt …`) ist für diese Systeme gemacht. Auf anderen installierst du die genannten Programme mit der Paketverwaltung deines Systems und führst dann alles nach dem ersten `&&` aus.

> **Gemietete Nextcloud?** Für diesen Schritt musst du dich an dem Rechner selbst anmelden können, auf dem Nextcloud läuft. Bei einer gemieteten Nextcloud geht das meist nicht. Alles andere in Fundus funktioniert trotzdem.

### Schritt 5: E-Mail und Internetdienste erlauben {#fh-setup-allow}

Alles ist zunächst ausgeschaltet. Fundus nimmt keine Verbindung nach außen auf, bis du es erlaubst.

- **E-Mail-Konten erlauben (IMAP)**, unter **Erfassen**: Benutzer dürfen ihre Postfächer in die Suche aufnehmen.
- **Internetdienste erlauben**, unter **Dienst und Speicher**: Ortsnamen für Fotos und Albumcover für Musik.

![Internetdienste](setup-services 55%)

Im Abschnitt **KI** kannst du eine Verbindung zu einer KI hinterlegen, im Internet oder im eigenen Netz. Sie ist für spätere Funktionen vorgesehen. Zurzeit sendet Fundus keine Dokumente an die KI, nur **Verbindung prüfen** stellt eine kurze Frage.

### Schritt 6: Die eigenen Ablageordner anlegen {#fh-setup-filing}

Ab hier richtet jeder Benutzer für sich ein. Die Ablage ist noch **experimentell** und deshalb zuerst ausgeschaltet. Schalte sie ein unter Profilbild → **Einstellungen** → **Fundus** (unter „Persönlich“) → **Ablage (experimentell)** → **einschalten**. Wer schon Ablageordner hat, bei dem ist sie an.

Sobald Fundus alle Dateien eingelesen hat und es noch keine Ablageordner gibt, erinnert ein Hinweis über der Trefferliste daran:

![Der Hinweis auf die Vorschläge](setup-offer 50%)

- **Vorschläge ansehen …** öffnet die persönlichen Einstellungen gleich mit den Vorschlägen. Angelegt wird erst etwas, wenn du sie übernimmst.
- **Nicht mehr anzeigen** blendet den Hinweis auf allen Geräten aus. Die Ablage kannst du trotzdem jederzeit einrichten.

Ohne den Hinweis geht es so: Profilbild → **Einstellungen** → **Fundus** (unter „Persönlich“). In der Fundus-App führt das Zahnrad :icon-gear: → **Einstellungen in Nextcloud** dorthin.

Solange du keine Ablageordner hast, stehen dort gleich die **Vorschläge**, auf blauem Grund. Sie zeigen die Ordner der Vorlage. Die Zahl hinter jedem Namen sagt, wie viele deiner Dokumente dort landen würden:

![Vorschlag für die Ablage](setup-proposal 60%)

Bei **Vorlage** wählst du, woraus die Vorschläge kommen, zum Beispiel **Privatperson** oder **Firma**. Zur Auswahl steht, was der Administrator für dich freigegeben hat. Die passenden Ordner erscheinen sofort. Fundus merkt sich die Wahl für dieses Konto, so kann ein privates Konto eine andere Vorlage haben als das der Firma. Du kannst sie jederzeit ändern, angelegte Ablageordner bleiben dabei, wie sie sind.

Bei Vorlagen wie **Firma** trägst du auch die eigenen Mailadressen ein. Daran erkennt Fundus, welche Rechnungen und Angebote von dir stammen:

![Die Vorlage Firma mit eigenen Mailadressen](setup-proposal-company 60%)

Übernommen wird, was einen Haken hat. Ganz unten steht, wie viele Ordner es sind, zum Beispiel **10 Ordner übernehmen**:

![Übernehmen](setup-proposal-take 60%)

Haken haben zunächst nur Ordner, für die es Dokumente gibt. Nach dem Übernehmen siehst du **Meine Ablage**, die neuen Ordner leuchten kurz auf:

![Die fertige Ablage](setup-filing-done 55%)

Oben wechselst du zwischen **Meine Ablage** und **Vorschläge**. Was du an den Vorschlägen geändert hast, bleibt dabei erhalten, bis du sie übernimmst, abbrichst oder die Seite verlässt. Ordner, die du schon hast, fassen die Vorschläge in einer Zeile zusammen, neue sind mit **neu** gekennzeichnet.

Die Vorlage **Privatperson** besteht aus sieben Ordnern wie im Regal: 1 Finanzen & Banken, 2 Versicherungen & Altersvorsorge, 3 Wohnen & Alltag, 4 Arbeit & Steuern, 5 Persönliches, Gesundheit & Familie, 6 Anschaffungen & Garantien, 7 Notfälle. Die Ziffern halten sie in dieser Reihenfolge. Dazu kommen Fotos und Clips. Vollmachten und Patientenverfügung stehen in Ordner 5 und in Ordner 7, die Datei gibt es trotzdem nur einmal.

**Die Ablage ganz neu aufbauen:** Öffne **Vorschläge** und setze den Haken bei **Meine bisherige Ablage durch diesen Vorschlag ersetzen**. Du siehst die neue Ablage mit ihren Zahlen und kannst sie noch ändern. Erst **Ablage ersetzen …** entfernt die bisherigen Ordner und legt die neuen an. Fundus fragt vorher nach und bietet an, die jetzige Ablage als Datei zu sichern. Diese Datei enthält Ordner, Register und Regeln, nicht aber, was du von Hand eingeordnet hast. Deine Dokumente bleiben, wo sie sind, und der Privatbereich bleibt unberührt.

Einen eigenen Ordner legst du mit **Neuer Ablageordner** an. Unter **Regeln** stehen zwei Zeilen:

- **Hinein kommt:** die Zeilen, nach denen Dokumente hierher kommen, siehe [unten](#fh-rule-lines). Steht dort „Nimmt jedes Dokument dieser Art auf, egal von wem“, liegt zum Beispiel jede Rechnung in diesem Register. Mit × dahinter nimmst du das weg.
- **Sortiert nach:** die Stufen im Ordner, zum Beispiel Empfänger, Arzt und Jahr. Eigene Stufen legst du dort mit **Eigene Stufe …** an, siehe [unten](#fh-levels). Ein Tipp auf eine Stufe zeigt ihre Namen oder Wörter, dort kannst du sie ergänzen und entfernen. Den **Empfänger** liest Fundus selbst aus der Anschrift. Personen stehen in der Ablage als „Muster, Max“, auch als **Absender**: So liegen alle Vornamen eines Nachnamens beieinander. „Max Muster“ und „Muster, Max“ sind dieselbe Person. Namen, die nur im Text vorkommen, zählen nicht als Empfänger. Was du bei der Stufe **Empfänger** einträgst, findet Fundus zusätzlich im Dateinamen oder Titel und als Patient: Ein Befund über Erika kommt zu Erika, auch wenn er an eine Praxis adressiert ist. Register mit Kontonummern nennen den Inhaber, wenn er nicht der Empfänger der Auszüge ist.

![Die Regeln eines Ablageordners](binder-rules 70%)

Selten Gebrauchtes steht hinter **Mehr**, zum Beispiel der Haken **Fotos und Videos** für einen Ordner mit deinen Aufnahmen.

### Eigene Stufen: Name, Wort oder Nummer {#fh-levels}

Unter **Regeln** bei **Sortiert nach** auf **+ Stufe** und dann **Eigene Stufe …** tippen. Gib ihr einen Namen und wähle, was sie ist:

- **ein Name:** Personen oder Firmen, zum Beispiel für „Hausverwaltung“. Du wählst sie aus der Liste der bekannten Namen oder gibst einen neuen ein. „Max Muster“ und „Muster, Max“ sind dasselbe. Ein Name zählt, wenn er Absender oder Empfänger des Dokuments ist, nicht wenn der Text ihn nur erwähnt, etwa in einer Buchung.
- **ein Wort:** zum Beispiel für „Versicherungsart“ die Wörter Haftpflicht, Hausrat und Rente. Fundus sucht sie im ganzen Text, und jedes bekommt ein Register.
- **eine Nummer:** Du gibst an, was davor steht, zum Beispiel „Kundennummer“. Jede Nummer bekommt ein Register.

**Eine Person, zwei Schreibweisen?** Stehen „Muster, Erika“ und „Muster, Erika Maria Luise“ als zwei Register da, tippe unter **Sortiert nach** auf die Stufe, zum Beispiel **Empfänger**:

1. Wähle „Muster, Erika“ aus der Liste. So heißt das Register.
2. Tippe in ihrer Zeile auf **+ Alias …** und wähle „Muster, Erika Maria Luise“. Ihre Dokumente liegen jetzt mit im Register „Muster, Erika“.

Aliase gibt es an jeder Stufe, an der etwas eingetragen wird, auch an eigenen:

- **Absender, Arzt, Bank:** Tippe auf die Stufe. Dort stehen die Namen, die Fundus schon kennt, jeder mit **+ Alias …**. Antippen, die andere Schreibweise wählen, fertig. So liegen zum Beispiel „Stadtwerke Muster“ und „Muster Energie“ in einem Register.
- **Konto und Art des Dokuments:** genauso.
- **Wörter:** „Haftpflicht“ mit dem Alias „Liability“. Beides liegt im Register „Haftpflicht“.
- **Nummern:** Jede Nummer hat von selbst ihr Register. Sollen zwei Konten zusammen liegen, trage bei **Konto** einen Namen ein, zum Beispiel „Haushalt“, und gib ihm beide Kontonummern als Alias.

**Vom Scan falsch gelesene Absender** legt Fundus von selbst zum richtigen, zum Beispiel „Musikschu1e Muster“ zu „Musikschule Muster“. Dafür muss die Schreibweise fast gleich sein und außerdem eine IBAN, Telefonnummer, Steuernummer oder Webadresse auf den Dokumenten von beiden übereinstimmen. Den Grund nennen die Eigenschaften des Dokuments. Sollen zwei Namen getrennt bleiben, trage beide bei **Absender** ein.

Einträge und Aliase gelten überall: in allen Ablageordnern und auch in den [Regeln](#fh-rule-lines). Das × am Alias trennt beide wieder. Vor dem Entfernen fragt Fundus nach, denn auch das gilt in allen Ablageordnern. Statt einzelner Aliase kannst du auch „Muster, Erika*“ eingeben. Der Stern steht für beliebige weitere Vornamen und nimmt auch „Muster, Erika und Max“ mit. In der Namensliste stehen dann nur noch Namen, die keiner deiner Einträge erfasst. Das Register heißt „Muster, Erika“.

Ob eine Stufe ein Name oder ein Wort ist, kannst du später ändern: auf die Stufe tippen. Stufen aus Versionen vor 1.3.6.39 sind Wörter. Eine Stufe ohne Namen oder Wörter hat keine Wirkung, Fundus weist in den Regeln darauf hin. Eigene Stufen entstehen auch [beim Ablegen](#fh-place-order).

### Regeln mit „und“ und „oder“ {#fh-rule-lines}

Bei **Hinein kommt** genügt **eine** Zeile, damit ein Dokument hierher kommt. Innerhalb einer Zeile muss **alles** zutreffen. Steht derselbe Name in zwei Schreibweisen auf deinen Dokumenten, tippe hinter ihm auf **+ Alias …** und wähle die andere: Eine Zeile genügt dann für beide. Der Alias gilt auch überall sonst.

1. **+ Regel …** oder **+ oder …** beginnt eine neue Zeile. Wähle zuerst, wonach es geht: **Empfänger**, **Absender**, **Arzt**, eine eigene Stufe mit Namen, **Wort im Text** oder **Ordner**. Ein **Ordner** allein in der Zeile hat Vorrang: Alle Dokumente darin liegen hier und in keinem anderen Register, das sie nach einer anderen Regel holen würde. Nur was du von Hand anders ablegst, geht vor.
2. Bei Namen erscheint sofort die Liste der bekannten, die häufigsten oben. Tippe einen an, oder tippe ein paar Buchstaben, um die Liste zu verkürzen. **Enter** übernimmt genau das, was du getippt hast. Die Reihenfolge von Vor- und Nachname ist egal.
3. **+ und …** in einer Zeile fügt eine weitere Bedingung hinzu.
4. Das × nimmt einen Eintrag weg, beim letzten verschwindet die Zeile. Rechts steht, wie viele Dokumente die Zeile findet.

Ein Beispiel für das Register „Gartenstraße“: *Empfänger Muster, Erika* und *Wort Gartenstraße*, oder *Empfänger Nordlicht GmbH*. So liegen dort Erikas Briefe, in denen die Straße vorkommt, und dazu alle Briefe an die Firma.

- **Empfänger** ist, wen Fundus auf dem Dokument als Empfänger gelesen hat. Eine Zeile mit Empfänger oder mit einem Namen einer eigenen Stufe gilt unabhängig davon, was die Ordner darüber verlangen.
- **Register unter einem Ordner mit Regel** nehmen nur auf, was zu beiden passt. Nimm bei **Eingrenzen** den Haken weg, dann gilt nur die Regel des Registers. Was ein Register bisher allein aufgenommen hat, behält es, auch wenn du es verschiebst, etwas mit dem Ordner darüber zusammenlegst oder dort eine Regel einträgst.
- **Ein Wort neben einem solchen Namen** darf irgendwo im Text stehen, „Gartenstr.“ zählt wie „Gartenstraße“. Sonst muss das Wort im Namen, im Titel oder am Anfang stehen. Steht es nur im Text, braucht es ein zweites Zeichen, etwa ein weiteres Wort von hier. Ein Ausdruck aus mehreren Wörtern, den du selbst eingibst, genügt allein; Zeilenumbrüche und Leerzeichen aus einem PDF stören nicht.
- **Ein Minus** vor einem Wort heißt „ohne“, zum Beispiel „-Mahnung“ in **+ und …**.

> **Tipp:** Warte mit diesem Schritt, bis Fundus alle Dateien eingelesen hat. Sonst fehlen Ordner, deren Dokumente noch nicht bekannt sind. Mit **Vorschläge** lassen sie sich jederzeit ergänzen.

### Schritt 7: Ordner für die Texterkennung wählen {#fh-setup-myocr}

Diesen Abschnitt gibt es nur, wenn der Administrator die Texterkennung eingerichtet hat (Schritt 4). Sie ist dann für alle deine Ordner eingeschaltet. Möchtest du nur bestimmte Ordner, trage sie bei **In diesen Ordnern erkennen** ein:

![Texterkennung für bestimmte Ordner](setup-my-ocr 55%)

### Schritt 8: Ein E-Mail-Postfach hinzufügen {#fh-setup-mail}

Diesen Abschnitt gibt es nur, wenn der Administrator E-Mail-Konten erlaubt hat (Schritt 5).

1. Unter **E-Mail-Konten** auf **Konto hinzufügen**.
2. IMAP-Server, Benutzername und Passwort eintragen. Den Namen des Servers nennt dir dein Mailanbieter.
3. Auf **Ordnerliste abrufen**. Wird sie grün bestätigt, stimmt alles.
4. Auf **Speichern**.

![E-Mail-Konto hinzufügen](setup-mail 45% right:2)

Die Mails bleiben auf deinem Mailserver. Fundus merkt sich nur, was es für die Suche braucht.

### Schritt 9: Den Privatbereich einschalten (wenn gewünscht) {#fh-setup-private}

Dateien aus privaten Ordnern erscheinen erst nach einem eigenen Passwort. Unter **Privatbereich** auf **Passwort festlegen …**:

![Passwort für den Privatbereich](setup-private 45%)

Danach bei **Private Ordner** die Ordner auswählen. Mehr dazu unter [Privatbereich](#fh-private).

### Schritt 10: Fundus als App auf dein Gerät holen {#fh-install}

Auf der Fundus-Seite in Nextcloud links oben das Zahnrad :icon-gear: → **Fundus im Browser öffnen/installieren**:

![Die Einstellungen auf der Fundus-Seite](setup-menu 38%)

Dann die Seite als App ablegen:

- **iPhone und iPad:** Teilen → Zum Home-Bildschirm
- **Android:** Menü von Chrome → App installieren
- **Chrome und Edge am Computer:** das Installations-Symbol in der Adressleiste
- **Safari auf dem Mac:** Ablage → Zum Dock hinzufügen

Fertig. Ein Wort oben eingeben genügt, Fundus sucht in Namen und Inhalten.

## Der erste Blick {#fh-what}

Am Computer und auf dem quer gehaltenen iPad steht links die Liste und rechts das geöffnete Dokument.

![Die Fundus-App mit Nummern](overview 85%)

| Nr. | Was es ist | Wozu |
|---|---|---|
| 1 | Suchfeld | Wörter eingeben, Fundus sucht in Namen und Inhalten |
| 2 | Filter :icon-filter: | nur Mails, nur PDFs, nur diese Woche … |
| 3 | Zahnrad :icon-gear: | Einstellungen, Hilfe, Abmelden |
| 4 | Ablage | deine Dokumente nach Themen geordnet |
| 5 | Liste | ohne Suchwort: das Neueste zuerst |
| 6 | Blätterpfeile | eine Seite weiter; halten: ganz an den Anfang oder ans Ende |
| 7 | Plus :icon-plus: | Notiz, Webseite, Dokument oder Fotos erfassen |
| 8 | Knöpfe | :icon-find: im Text suchen, :icon-star: Favorit, :icon-tag: Eigenschaften, :icon-edit: Bearbeiten, :icon-full: Liste ausblenden, :icon-share: Teilen |
| 9 | Dokument | hier liest, siehst und hörst du |

Die Pfeile links und rechts im Dokument führen zum vorigen und nächsten Eintrag der Liste, was immer es ist. Willst du nur durch Fotos blättern, stell den Filter auf Fotos. Alle Pfeile verschwinden nach einigen Sekunden. Bewegst du die Maus oder tippst ins Dokument, sind sie wieder da. Ein Klick oder Tipp auf eine freie Stelle blendet sie auch sofort aus, der nächste wieder ein.

Suchst du etwas Neues, bleibt das Dokument rechts stehen. Klickst oder tippst du hinein, rollt die Liste zu seiner Karte, falls es in der neuen Trefferliste vorkommt.

Auf dem Handy siehst du zuerst nur die Liste. Tippst du einen Eintrag an, füllt er den Bildschirm. Zurück geht es mit dem Pfeil oben links oder mit einem Wisch vom linken Rand nach rechts.

> **Tipp:** Die Linie zwischen Liste und Dokument lässt sich verschieben. Ein Doppelklick darauf stellt die normale Aufteilung wieder her.

## Suchen {#fh-search}

Einfach ein oder mehrere Wörter eingeben. Gefunden wird, was **alle** Wörter enthält. Die Fundstellen sind gelb markiert, in der Liste und im geöffneten Dokument.

![Suche nach „rechnung“](search 75%)

Fundus ist dabei nicht pingelig:

- **rechnung** findet auch „Rechnungen“ und „Rechnungsnummer“.
- **mueller** findet auch „Müller“, **strasse** auch „Straße“.
- **todo** findet auch „to do“.
- Groß- und Kleinschreibung ist egal.

### Genauer suchen

Diese vier Eingaben reichen für fast alles:

| Eingabe | Findet |
|---|---|
| `"rechnung strom"` | genau diese Wörter in dieser Reihenfolge |
| `rechnung -strom` | Rechnungen, in denen „Strom“ **nicht** vorkommt |
| `rechnung ODER mahnung` | eines von beiden |
| `rechnung neumann` | die Rechnungen von Neumann zuerst, danach alles andere mit beiden Wörtern |

> **Tipp:** Gib nur ein **?** ein. Fundus zeigt dann alle Sucheingaben, die es gibt.

![Alle Sucheingaben](search-table 42%)

### Alle Sucheingaben

| Eingabe | Wirkung |
|---|---|
| `"rechnung"` | nur das ganze Wort, nicht „Rechnungen“ |
| `rech*` | beliebige Zeichen an dieser Stelle |
| `m?ller` | genau ein beliebiges Zeichen |
| `(rechnung ODER mahnung) strom` | Klammern fassen zusammen |
| `"rechnung * strom"` | ein oder mehrere Wörter dazwischen |
| `rechnung NAHE(5) strom` | höchstens fünf Wörter dazwischen |
| `100..500` | eine Zahl von 100 bis 500 |
| `titel:rechnung` | im Namen oder Titel |
| `text:rechnung` | nur im Inhalt |
| `pfad:scans` | im Namen der Datei oder ihres Ordners |
| `ordner:/Scans` | nur in diesem Ordner |
| `typ:pdf` | nur diese Art, auch `typ:docx` oder `typ:ocr` |
| `nach:2025` und `vor:2025-06` | geändert nach oder vor diesem Zeitpunkt |
| `art:rechnung` | nur diese Dokumentenart |
| `von:neumann` | nur von diesem Absender |
| `ablage:Fahrzeuge` | nur aus diesem Ablageordner |

Die englischen Formen gehen auch, zum Beispiel `OR`, `after:` und `filetype:`.

Rechnungen, Verträge, Kontoauszüge und die anderen Dokumentenarten erkennt Fundus in deutschen und englischen Dokumenten. Auch suchen kannst du in beiden Sprachen: `art:rechnung` und `art:invoice` finden dasselbe.

### Nummern, Beträge und Mailadressen

Rechnungsnummern, Beträge, Datumsangaben und Versionen gibst du so ein, wie sie dastehen: `2026-1187`, `549,00` oder `04.11.2026`. Eine Mailadresse findet genau diese Adresse.

### Was oben steht

Die Reihenfolge wählst du im Filter. Bei **Beste Treffer** lernt Fundus mit: Was du oft öffnest, rückt nach oben. Dieses Wissen bleibt auf deinem Server. Tippst du ins leere Suchfeld, erscheinen deine letzten Suchen. **Verlauf löschen** darunter löscht auch das Gelernte.

## Filtern {#fh-filter}

Mit dem Filter grenzt du die Liste ein. Du kannst mehrere Arten zugleich wählen, dazu einen Ordner und die Sortierung.

![Der Filter](filter 34%)

Jeder Knopf kennt drei Stellungen:

1. **Einmal tippen:** nur diese Art zeigen.
2. **Noch einmal tippen:** diese Art ausblenden, der Knopf ist dann durchgestrichen.
3. **Ein drittes Mal:** wieder aus.

![PDFs sind ausgeblendet](filter-off 45%)

Manche Knöpfe klappen weitere Möglichkeiten auf. **E-Mail** bietet zusätzlich „Nicht gelesen“, **Musik & Audio** bietet Interpret, Album und Titel, **Zeitraum** bietet heute, diese Woche und mehr. Bei „Letzte 24 h“ lassen sich Zahl und Einheit antippen und ändern.

![Mails der letzten 24 Stunden](filter-time 45%)

Was gerade gilt, steht als kleine Schilder über der Liste. Ein × nimmt den Filter weg:

![Aktive Filter über der Liste](filter-pills 42%)

### Filter speichern

Ganz unten im Filter stehen zwei Knöpfe:

- **Speichern unter …** legt die Einstellung unter einem Namen ab. Sie steht danach oben im Filter und auf allen deinen Geräten bereit.
- **Als Standard speichern** bestimmt, was der Knopf **Zurücksetzen** einstellt.

![Filter speichern](filter-save 45%)

Drei Beispiele sind schon da: „Good Morning“ zeigt die Mails der letzten 24 Stunden, „Mucke“ nur Musik und „Favorite Clips“ deine Lieblings-Clips.

> **Gut zu wissen:** Ohne eigenen Standard zeigt **Zurücksetzen** wieder alles: alle Arten, das Neueste zuerst. Möchtest du zum Beispiel E-Mails immer ausblenden, schalte sie im Filter ab und tippe dann auf **Als Standard speichern**.

> **Schneller:** Ein langer Druck auf den Filter-Knopf setzt den Filter sofort zurück. Dein Suchwort bleibt.

## Mit der Liste arbeiten {#fh-list}

![Ein Eintrag mit Nummern](card 55%)

| Nr. | Was es ist |
|---|---|
| 1 | die Art der Datei, bei Fotos, Videos, Musik und Clips ein kleines Bild |
| 2 | der Stern :icon-star: für Favoriten, ein Tipp schaltet ihn um |
| 3 | der Titel; bei Rechnungen und Ähnlichem mit der Nummer |
| 4 | Art und Absender, Dateiname, Ordner und Datum |
| 5 | ein Stück aus dem Text, dein Suchwort ist markiert |

Der goldene Rahmen zeigt, was du zuletzt geöffnet hast. Ein orangefarbener Punkt bedeutet: Diese Mail ist noch ungelesen.

### Löschen

**Am Computer** bewegst du die Maus rechts oben auf den Eintrag. Dort erscheinen das Kästchen zum [Auswählen](#fh-select) und der Papierkorb:

![Der Papierkorb unter der Maus](card-buttons 45%)

Nach dem Papierkorb :icon-trash: fragt Fundus noch einmal nach:

![Rückfrage vor dem Löschen](delete 45%)

**Auf Handy und Tablet** ziehst du den Eintrag nach links und tippst auf den roten Papierkorb :icon-trash::

![Nach links ziehen zum Löschen](phone-delete 32%)

Gelöschtes liegt im Papierkorb von Nextcloud und lässt sich dort wiederherstellen. Bei einem Ordner mit Inhalt nennt die Rückfrage die Zahl der Dateien darin. Was andere mit dir teilen, kannst du hier nicht löschen.

### Karten auswählen {#fh-select}

Alles andere machst du auf jedem Gerät gleich: erst auswählen, dann unten in der Leiste antippen, was geschehen soll. Das gilt für einen Eintrag genauso wie für viele.

**Auf Handy und Tablet** drückst du lange auf eine Karte. Danach genügt ein kurzer Tipp, um weitere Karten an- oder abzuwählen. **Am Computer** fährst du mit der Maus in die rechte obere Ecke der Karte und klickst auf das Kästchen mit Haken. Lange drücken geht mit der Maus ebenso:

![Drei Einträge ausgewählt](select 34%)

| Knopf | Was er tut |
|---|---|
| **Ablegen** | ordnet alles in einen Ablageordner und ein Register ein |
| **In den Eingang** | nur bei abgelegten Dokumenten: nimmt sie aus der Ablage heraus, mehr dazu unter [Zurück in den Eingang](#fh-filing-back) |
| **Eigenschaften** | ändert Tags, Art, Absender und Betreff, mehr dazu unter [Eigenschaften](#fh-props) |
| **Erfassen** | nur bei Mails: macht aus jeder ein Dokument, mehr dazu unter [Mails als Dokument erfassen](#fh-mail-clip) |
| **Favorit** | nimmt alles in die Favoriten auf oder wieder heraus |
| **Löschen** | fragt einmal für alle nach, danach hast du einige Sekunden für **Rückgängig** |

- **Viele auf einmal:** mit dem Finger oder der Maus über die Kreise fahren. Der Kreis oben links wählt die ganze Liste, bis zu 2.000 Einträge. Ein Strich darin heißt, dass erst einige ausgewählt sind. Sind alle ausgewählt, wählt er sie wieder ab, und du kannst von vorn beginnen.
- **Nur was du siehst:** Ausgewählt ist immer nur, was in der aktuellen Liste steht. Verschwindet eine Karte daraus, weil du sie abgelegt hast oder etwas anderes suchst, ist sie nicht mehr ausgewählt.
- **Mit der Tastatur am Computer:** ⌘ oder Strg gedrückt halten und klicken wählt einzelne Karten, mit der Umschalttaste alles bis zur angeklickten.
- **Beenden:** mit **Fertig** ganz links in der Leiste, am Computer auch mit Esc. Bis dahin bleiben die Kreise stehen, auch wenn keine Karte ausgewählt ist.

### Noch mehr Handgriffe

- **Neu laden:** die Liste am Anfang nach unten ziehen.
- **Favoriten sammeln:** im Filter auf **Favoriten** tippen. Sie stehen dann oben, oder die Liste zeigt nur sie.

## Ansehen und bearbeiten {#fh-view}

### Fotos und Videos

Fotos und Videos füllen immer den verfügbaren Platz, auch kleine; ihr Seitenverhältnis bleibt. Ein Doppeltipp oder Doppelklick zeigt ein kleines Foto in Originalgröße, der nächste wieder groß. In alle anderen Fotos zoomt er hinein und wieder heraus. Mit den Pfeilen oder durch Wischen geht es zum nächsten Eintrag, durch die ganze Liste. Die Pfeile verschwinden nach einigen Sekunden, ein Tipp ins Bild holt sie zurück. Das :icon-info: zeigt, wann und wo das Foto entstanden ist und mit welcher Kamera. „Karte“ öffnet den Ort.

![Ein Foto mit seinen Aufnahmedaten](photo 65%)

Zum Vergrößern zwei Finger spreizen, am Trackpad ebenso. Videos spielt Fundus direkt ab.

### PDFs

Hast du vorher gesucht, öffnet sich das PDF gleich an der ersten Fundstelle. Mit den Pfeilen neben dem Suchfeld springst du zur nächsten.

![PDF an der Fundstelle](pdf 65%)

- **Größer und kleiner:** zwei Finger spreizen, doppelt tippen oder ⌘ bzw. Strg und das Mausrad. Am Mac geht auch der Doppelklick. Den Doppeltipp auf Magic Mouse oder Trackpad versteht nur Chrome, bei Fotos ebenso; Safari meldet ihn keiner Seite.
- **Text kopieren:** mit der Maus markieren, auf Handy und Tablet lange drücken.
- **Ohne Netz:** Zuletzt geöffnete PDFs behält die App auf dem Gerät.

### Notizen und Clips

Ein Tipp auf den Stift :icon-edit: öffnet die Notiz zum Schreiben. Aus dem Stift wird ein Haken :icon-check:, er sichert und beendet das Bearbeiten. Geschrieben wird in [MiniMark](#fh-minimark). Am Computer sichert auch ⌘S bzw. Strg+S.

![Eine Notiz bearbeiten](note-edit 65%)

Vergisst du das Sichern, fragt Fundus nach, bevor etwas verloren geht.

### Programmcode

Programmdateien zeigt Fundus farbig, in rund 190 Sprachen. Im Filter findest du sie unter **Code**.

![Programmcode](code 65%)

### Word, Excel und PowerPoint

Diese Dateien öffnen sich in Nextcloud Office, wenn es auf deinem Server eingerichtet ist. Änderungen werden dort automatisch gesichert. Ihren Text durchsucht Fundus, auch den der alten Formate (`.doc`, `.xls`, `.ppt`) ab Word 6. Dateien mit Passwort findest du nur über ihren Namen.

### Im Dokument suchen

Die Lupe :icon-find: oben sucht nur im geöffneten Dokument. Am Computer geht das auch mit ⌘F bzw. Strg+F.

## Die Ablage {#fh-filing}

Die Ablage ordnet deine Dokumente nach Themen, wie Aktenordner im Regal. Verschoben wird dabei nichts: Die Dateien bleiben in ihren Nextcloud-Ordnern.

> **Ablage nicht zu sehen?** Sie ist noch experimentell und lässt sich in den persönlichen Einstellungen von Fundus ein- und ausschalten: **Ablage (experimentell)** → **einschalten**. Ausgeschaltet fehlt alles, was zu ihr gehört: **Ablage ›**, **Ablegen**, **Ordner einordnen** und die Ablageorte auf den Karten. Deine Ordner und Regeln bleiben gespeichert. Der Ordner [Privat](#fh-private) erscheint beim Entsperren trotzdem.

> **Noch keine Ablageordner?** Sie legst du einmal an, am schnellsten mit den Vorschlägen von Fundus. Ein Hinweis über der Trefferliste führt dorthin, sonst findest du sie in den persönlichen Einstellungen unter **Vorschläge**. Wie das geht, steht unter [Die eigenen Ablageordner anlegen](#fh-setup-filing). Solange es keine gibt, fehlt der Knopf **Ablage ›**. Wird die Ablage zum ersten Mal berechnet, fehlt der Knopf bis dahin; er kommt von selbst.

**Ablage ›** über der Liste öffnet sie. Die Zahl sagt, wie viele Dokumente in einem Ablageordner liegen:

![Die Ablage](filing 65%)

Tippe auf einen Ablageordner, um hineinzugehen. Das Suchfeld sucht jetzt nur noch darin. In der Zeile über der Liste steht in Klammern immer, wie viele Dokumente hier liegen:

![Im Ablageordner „Handwerker“](filing-in 65%)

- **Mit einem Suchbegriff:** In der Ablage findet die Suche nur, was in einem Ablageordner oder im Eingang liegt. Alles andere, zum Beispiel Musik, findest du außerhalb der Ablage (Pfeil ←). Die Zahlen zeigen dann nur die Treffer, je Ablageordner und Register. Ablageordner und Register ohne Treffer erscheinen erst wieder, wenn du den Suchbegriff löschst.
- **Zurück:** der Pfeil ← geht eine Stufe höher. Lange gedrückt geht es ganz nach oben.
- **Goldenes Schild am Eintrag:** Es zeigt, wo das Dokument liegt. Ein Tipp führt dorthin.
- **Register:** Größere Ablageordner sind unterteilt, zum Beispiel „Fahrzeuge“ in „Werkstatt und TÜV“.
- **Nach einer geänderten Regel:** Fundus zählt nur den geänderten Ablageordner neu. Das dauert meist einen Moment. Solange stehen Punkte statt der Zahlen da. Register und Einträge erscheinen danach von selbst.
- **In den Einstellungen etwas geändert?** Die Ablage in der App zieht von selbst nach, etwa zwei Sekunden nach deiner letzten Eingabe. In einem anderen Browser oder auf einem anderen Gerät, sobald du dort wieder in die App gehst.
- **Es zählt noch?** Du kannst weiterblättern. Fundus zeigt so lange den letzten Stand und bringt ihn auf den neuesten, sobald die Ablage berechnet ist. Auch nach einem Update oder Neustart des Servers ist die letzte Ablage sofort da.
- **Eingang:** Hier liegt, was Fundus nicht sicher zuordnen konnte.

### Ablegen: Ähnliche kommen gleich mit {#fh-place}

Du legst **ein** Dokument an seinen Platz, Fundus sucht die ähnlichen und nimmt sie mit. Künftige kommen von selbst dorthin.

1. In der Liste die Karte auswählen (lange drücken, am Computer das Kästchen anklicken) und unten auf **Ablegen** tippen. Du kannst auch mehrere auswählen. Am Computer geht es außerdem mit der rechten Maustaste im geöffneten Dokument.
2. Zum passenden Ablageordner und Register gehen. Fehlt es noch, legst du es dort mit **Neues Register …** an. **Aufbau wie …** gibt ihm die gleichen Unterregister wie einem anderen. Das geht auch unter einem Register, das von selbst entstanden ist, zum Beispiel „Nachlass“ unter dem Namen eines Empfängers. Was du dort ablegst, liegt nur dort und wird nicht zusätzlich nach Bank oder Jahr einsortiert. Ein solches Register verschwindet wieder von selbst, wenn es leer ist und kein eigenes Register mehr darin liegt.
3. Auf **Hier ablegen** tippen.

![Abgelegt, die ähnlichen sind mitgegangen](place-done 80%)

Danach siehst du, was mitgegangen ist. Ein Tipp auf einen Namen zeigt, wie das Dokument beginnt.

- **Gehört nicht dazu:** Das Dokument bleibt, wo es war, und Fundus achtet künftig auf den Unterschied.
- **Gehört dazu:** nimmt eines von denen auf, bei denen Fundus unsicher war.
- **Rückgängig:** nimmt das Ablegen zurück, solange du nichts anderes abgelegt hast. Regeln, Namen und Aliase, die du inzwischen eingetragen hast, bleiben. Auch ein neues Register bleibt, wenn du ihm schon eine Regel oder einen anderen Namen gegeben hast.
- **Was unterscheidet die beiden?** So fragt Fundus, wenn ein Dokument fast aussieht wie die in einem anderen Register, zum Beispiel bei zwei Wohnungen im selben Haus. Tippe an, was den Unterschied macht.

Mitgenommen wird nur, was am selben Platz lag. Was schon woanders abgelegt ist, bleibt dort.

### Weiter sortieren: Wörter im Dokument antippen {#fh-place-order}

Ein Ablageordner sortiert sich innen selbst, zum Beispiel **Gesundheit › Empfänger › Arzt › Jahr**. Dafür richtest du nichts ein: Tippe beim Ablegen einfach die Wörter im Dokument an, in der Reihenfolge, in der sortiert werden soll.

1. Die Karte in der Liste auswählen, auf **Ablegen** tippen und zum Ablageordner gehen. Unten steht der Text des Dokuments.
2. Ein Wort antippen, etwa den Namen des Empfängers. Bei einem Namen genügt ein Teil davon. Mit der Maus kannst du auch im Dokument daneben markieren.
3. Kennt Fundus das Wort noch nicht, fragt es einmal: „Was ist …?“ Tippe auf einen Vorschlag wie **Arzt** oder schreibe eine eigene Stufe hinein, zum Beispiel „Flugschule“, und wähle, ob sie [ein Name oder ein Wort](#fh-levels) ist.

![Ein Name, den Fundus noch nicht kennt](place-ask 80%)

Datum, Kennzeichen, Kontonummern und Nummern wie „Kunden-Nr.“ erkennt Fundus ohne Frage. Oben wächst der Pfad, darunter siehst du, wie sortiert wird:

![Empfänger, Arzt und Jahr angetippt](place-order 80%)

- **Reihenfolge ändern:** auf eine Stufe tippen, dann **weiter nach vorn**, **weiter nach hinten** oder **Entfernen**.
- **Alle anderen Dokumente** im Ablageordner sortiert Fundus nach denselben Stufen, auch künftige.
- **„ohne Arzt“:** Hier liegt, wo Fundus keinen bekannten Namen findet. Öffne ein Dokument, tippe den Namen an und dann auf **Anwenden**. Die übrigen Briefe dieses Arztes folgen.
- **Konten:** Eine IBAN und die Kontonummer darin sind für Fundus dasselbe Konto, ihre Auszüge liegen also in einem Register.
- **Banken:** Fundus erkennt die Bank am Absender, an IBAN, BIC oder Bankleitzahl oder am Namen im Text, bei IBANs aus rund 45 Ländern. Kennt Fundus eine Bank nicht, tippe ihren Namen einmal im Dokument an und wähle **Bank**. Er gilt dann für alle Auszüge dieser Bank.
- **Ein Scan ohne lesbaren Text:** Tippe auf die Stufe und wähle den Namen aus der Liste.
- **Zwei Schreibweisen, zwei Register?** Halte in der Ablage ein Register gedrückt, am Computer rechte Maustaste, und wähle **Umbenennen oder zusammenlegen …**.

Liegt das Dokument schon im richtigen Ordner, heißt der Knopf **Anwenden**. Fundus ändert dann nur die Sortierung.

### Warum liegt es hier? {#fh-place-why}

Fundus sagt es dir. In den Eigenschaften steht unter **Ablage**, im Ablegen-Dialog unter **Liegt in**, was das Dokument an seinen Platz gebracht hat, zum Beispiel:

- „Versicherungen: „Haftpflicht“ im Dateinamen oder Titel“: Ein Wort aus den Regeln des Ablageordners passt.
- „Wie ein Dokument, das du hier abgelegt hast“: Fundus hat es beim Ablegen gelernt. Dahinter steht, woran es das Dokument erkannt hat.
- „Du hast es hier abgelegt“: Das war deine eigene Entscheidung.
- „Jahr 2026: vom Datum auf dem Dokument“: daher kommt das Jahr.

**Passt es nicht?** Lege das Dokument mit **Ablegen** an den richtigen Platz. Führt ein Wort immer wieder in die Irre, nimm es in den Regeln des Ablageordners heraus.

Das Jahr nimmt Fundus aus dem ersten, was es findet: dem Datum im Dateinamen, dem Datum auf dem Dokument (etwa „Datum:“, „Musterstadt, den …“ oder „Stand:“), dem Datum der Datei. Bei Fotos zählt zuerst das Aufnahmedatum.

### Woran Fundus Dokumente erkennt {#fh-words}

Empfänger, Absender und Konto liest Fundus zuerst nach ihrer Lage auf dem Blatt. Daneben hilft eine Liste von Wörtern: Hinter „Kontoinhaber:“ steht zum Beispiel der Name des Empfängers. In den Eigenschaften steht dann „steht hinter „Kontoinhaber““. Steht „Empfänger“ oder „Rechnung an“ allein über einer Anschrift, ist sie die des Empfängers. Auf einer Rechnung mit Bankverbindung ist der Kontoinhaber nicht der Empfänger, und die Bank ist nicht der Absender. Was eine Bank schickt, ist nie eine Rechnung.

Die Art eines Dokuments liest Fundus an dem ab, was das Dokument über sich selbst sagt: zuerst an der Überschrift, dann an der eigenen Nummer („Rechnung Nr. 4711“), dann an den Feldern, zuletzt an Titel und Dateiname. Was nur in einem Satz oder in einer Tabelle vorkommt, zählt nicht: Ein Brief, der eine Rechnung erwähnt, ist keine, und ein Zahlungsauftrag über drei Rechnungen ist ein Zahlungsauftrag. Eine Buchungsbestätigung zählt nur dann als Reiseunterlage, wenn auch zwei Wörter einer Reise darin stehen, etwa Anreise und Abreise. Findet Fundus nichts davon, bleibt die Art offen.

Zu einem Namen gehören auch seine Titel und Zusätze: „Prof. Dr. med. dent. Erika Muster“, „Dipl.-Ing. (FH) Max Muster“, „Max Graf von Beispiel“, „Max Muster jun.“, ebenso ausländische wie „Dott.ssa“, „MUDr.“ oder „mgr inż.“. Ein Name endet nie hinter einem Titel. „Dr. med. Erika Muster“, „Dr. Erika Muster“ und „Erika Muster“ sind dieselbe Person und haben ein gemeinsames Register mit dem vollständigsten Namen, wenn der Vorname bekannt ist. Sollen sie getrennt bleiben, trage beide einzeln ein. „Praxis Dr. Muster“ ohne Vornamen bleibt für sich, und „Max Muster jun.“ ist jemand anderes als „Max Muster“. Abschlüsse hinter dem Namen („MBA“) lässt Fundus weg. Ein Paar steht unter seinem Familiennamen: „Max Muster und Frau Erika Muster“ heißt „Muster, Max und Erika“.

Firmennamen übernimmt Fundus ganz, aber ohne Rechtsform: „Hotel ‚Zum goldenen Löwen‘ GmbH“ heißt „Hotel Zum goldenen Löwen“, „Muster & Söhne GmbH & Co. KG“ heißt „Muster & Söhne“. Anführungszeichen, Bindestriche und Großschreibung machen keine andere Firma, „und“ statt „&“ auch nicht. Füllwörter wie „Deutschland“, „International“ oder „Vertrieb“ beenden den Namen. Alle diese Wörter und die Rechtsformen stehen in der Dokumenten-Erkennung. Hast du eine Firma früher mit ihrem kurzen Namen eingetragen, gilt der Eintrag weiter. Sollen zwei Firmen mit gleichem Anfang getrennt liegen, trage auch den langen Namen ein. Für Empfänger gilt dasselbe; in den Eigenschaften steht der Name so, wie er auf dem Papier gedruckt ist.

Eine Eigentümergemeinschaft heißt nach ihrer Straße: „WEG Musterstraße 18“ ist der Empfänger, auch wenn darunter „c/o“ und die Hausverwaltung stehen. Rechnungen an sie liegen mit den Abrechnungen der Gemeinschaft zusammen, nicht bei deinen Kaufbelegen. Dafür braucht der Ordner das Stichwort „WEG“ oder die Gemeinschaft als Empfänger und sein Register die Dokumentart „Abrechnung“.

Eine Mail, die du dir selbst geschickt hast und die mit einer Webadresse beginnt, zählt in der Ablage als Clip: Sie liegt im Ordner für Clips, und Stichwörter anderer Ordner holen sie nicht.

Die Wörter dafür, für Namen von Personen, Betreff, Datum und Nummern stehen in Listen. Der Administrator sieht und ändert sie alle in den Verwaltungseinstellungen von Fundus unter **Dokumenten-Erkennung**:

- **Wort suchen** zeigt, ob und in welcher Liste ein Wort steht.
- **+ Wort …** ergänzt ein eigenes. Ein `*` am Anfang oder Ende steht für beliebige Buchstaben, `*klinik*` passt also auch auf „Tagesklinik“.
- **×** entfernt ein eigenes Wort und schaltet ein eingebautes ab. Der Pfeil schaltet es wieder ein.
- **Alle zeigen** steht bei langen Listen, zum Beispiel bei den Vornamen.
- **Übernehmen** speichert alle Änderungen zusammen. Danach prüft Fundus alle Dokumente einmal im Hintergrund. Bei sehr vielen Dokumenten dauert das Stunden.

Hält Fundus eine Honorarnote nicht für eine Rechnung? Dann ergänzt der Administrator unter **Art des Dokuments** bei **Rechnung** das Wort „Honorarnote“. Ein eigenes Wort genügt immer allein, und die Suche nach „Honorarnote“ bevorzugt dann Rechnungen. Einen seltenen Vornamen ergänzt er unter **Namen von Personen**.

**Eigene Dokumentenart:** Unter **Art des Dokuments** ganz oben auf **+ Eigene Art …** tippen und einen Namen eingeben, zum Beispiel „Rezept“. Der Name ist gleich das erste Wort, weitere lassen sich ergänzen. Steht eines davon auf der ersten Seite oder im Dateinamen, bekommt das Dokument diese Art. Eine eigene Art lässt sich mit dem Stift umbenennen und mit **×** löschen; eine eingebaute schaltet **×** nur ab.

**Gleichartige Dokumente** zeigt, woran Fundus beim Ablegen erkennt, welche anderen Dokumente dazugehören. Änderungen dort gelten sofort.

Einige Listen ordnen zu, zum Beispiel **Banken mit anderem Namen**. Dort schreibt man „Alte Bank = Neue Bank“.

### PDFs mit beschädigtem Text {#fh-place-broken}

Manche PDFs sehen richtig aus, enthalten innen aber einen falschen Text. Das kommt zum Beispiel bei Kontoauszügen vor. Fundus prüft jedes PDF beim Einlesen und versucht, den Text zu retten. Gelingt das nicht, liest die Texterkennung die Seiten neu, sofern der Administrator sie eingerichtet hat. Die Datei selbst bleibt unverändert.

Bis dahin sortiert Fundus so ein PDF nicht nach seinem Inhalt, sondern nur nach Name, Ordner und Absender. Darauf weisen der Ablegen-Dialog und die Eigenschaften hin.

### Selbst markieren, nach Jahren ordnen {#fh-place-mark}

Welche Dokumente mitgehen, findet Fundus selbst. Liegt es daneben, tippe nach dem Ablegen auf **Selbst markieren …** und dann auf die Wörter, die auf allen stehen. Du kannst auch darüberstreichen. Ein zweiter Tipp nimmt die Markierung weg. Gleich darüber steht, wie viele Dokumente passen.

![Gelb muss draufstehen, Blau ist das Jahr](place-mark 80%)

- **Gelb** muss auf jedem Dokument stehen, und zwar ungefähr an derselben Stelle. Ein Bericht, in dem dieselben Wörter weit verstreut im Text vorkommen, gehört nicht dazu.
- **Blau** ist eine Jahreszahl. Fundus liest das Jahr auf jedem Dokument an dieser Stelle und legt es in das Register dieses Jahres. Fehlende Register entstehen von selbst. Steht dort kein Jahr, bleibt das Dokument im Register darüber.
- Soll es genau dieses eine Jahr sein, tippe noch einmal darauf. Dann wird die Zahl gelb.

**Ein Dokument steht im falschen Jahr?** Wähle seine Karte in der Liste aus und tippe unten auf **Ablegen**. Fundus beginnt dort, wo es liegt. Tippe die richtige Jahreszahl an und dann auf **Anwenden**. Mehr musst du nicht antippen: Fundus sucht die gleichartigen Dokumente selbst und ordnet auch sie nach dem Jahr an dieser Stelle.

**Aus einer Suche heraus:** Was du gesucht hast, ist beim Ablegen schon markiert. Das × nimmt es weg. Eine verknüpfte Suche wird als Ganzes zur Regel:

`"Musterbank" UND "Anna Beispiel" UND ("Kontoauszug" ODER "Depotauszug")`

Legst du ein Ergebnis davon ab, kommen Kontoauszüge und Depotauszüge an denselben Platz, auch künftige. Denselben Text kannst du in den persönlichen Einstellungen beim Ablageordner unter **Regeln** bei **Hinein kommt** [eintragen](#fh-rule-lines). Ein Minus davor heißt „ohne“.

> Fundus vergleicht den Text eines Dokuments, etwa die ersten zwei Seiten. Ein Scan braucht deshalb die [Texterkennung](#fh-ocr). Fotos und Videos werden einzeln abgelegt.

### Den Eingang in Stapeln leeren {#fh-place-stacks}

Im **Eingang** legt **Stapel verteilen …** gleichartige Dokumente auf Stapel. Ziehe einen Stapel mit der Maus an seinen Platz, oder tippe ihn an und wähle den Platz. Damit ist der ganze Stapel abgelegt.

![Stapel verteilen](place-stacks 75%)

Was Fundus beim Ablegen gelernt hat, steht in den [Eigenschaften](#fh-filing-props) des Ablageordners unter **Regeln** hinter **Mehr** in der Zeile **Gelernt**. Dort kannst du es wieder wegnehmen.

### Ordner und Regeln direkt in der Ablage ändern {#fh-filing-props}

1. In der Ablage einen Ordner oder ein Register gedrückt halten, am Computer mit der rechten Maustaste klicken.
2. **Eigenschaften …** wählen.

Es öffnet sich deine ganze Ablage mit ihren Regeln, eingestellt auf diesen Ordner. Du kannst alles ändern wie in den persönlichen Einstellungen: Regeln eintragen, Ordner und Register anlegen, umbenennen, verschieben und löschen. Am Computer steht sie neben der Liste; klickst du dort einen anderen Ordner an und wählst wieder **Eigenschaften …**, springt sie dorthin. Änderungen gelten sofort. Ein Tipp auf die Anzahl zeigt die Dokumente des Ordners.

Ein Register mit ✱ macht Fundus selbst. Es hat keine eigenen Regeln, deshalb öffnen sich die des Ordners darüber. Vorschläge und Zurücksetzen gibt es nur in den persönlichen Einstellungen.

Ganz unten sichert **Ablage exportieren** deine Ordner, Register und Regeln als Datei. **Ablage importieren …** ersetzt deine Ablage durch eine solche Datei. Fundus fragt vorher nach und bietet an, die jetzige Ablage zuerst zu sichern. Was du von Hand abgelegt hast, steht nicht in der Datei.

### Falsch abgelegt? Zurück in den Eingang {#fh-filing-back}

- **Einen ganzen Ablageordner oder ein Register:** in der Ablage gedrückt halten, am Computer mit der rechten Maustaste klicken, **Eigenschaften …** wählen und dort auf **×** tippen. Der Ordner verschwindet mit seinen Registern.
- **Über den Ablegen-Dialog:** die Karte auswählen, auf **Ablegen** tippen, dann oben auf **Ablage**. Der erste Ordner ist **Eingang – ohne Platz**. Gehe hinein und tippe auf **Hier ablegen**.
- **Mehrere Dokumente:** in der Liste auswählen und unten auf **In den Eingang** tippen. Fundus merkt sich, dass sie nicht dorthin gehören.
- **Doch nicht?** Direkt danach stellt **Rückgängig** alles wieder her, auch gelöschte Ordner.

Die Dokumente liegen danach immer im Eingang, egal wo sie vorher waren. Steht ein Dokument beim Löschen eines Ordners zugleich an einem zweiten Platz, bleibt es dort. Fotos und Videos zeigt der Eingang nicht.

### Ein Dokument selbst einordnen

1. Das Dokument öffnen.
2. Oben auf den Knopf mit dem Etikett :icon-tag: tippen. Aus der Liste geht es auch: lange auf den Eintrag drücken, am Computer mit der rechten Maustaste klicken.
3. Bei **Ablageordner** einen Namen wählen oder einen neuen eintippen.
4. Auf **Einordnen** tippen.

Sollen ähnliche Dokumente von selbst folgen, nimm [Ablegen](#fh-place) oder schreibe eine [Regel](#fh-rule-lines).

### Einen ganzen Ordner einordnen

Auf :icon-plus: und dann auf **Ordner einordnen**. Wähle den Nextcloud-Ordner und den Ablageordner. Mit dem Haken unten gilt das auch für alles, was später dazukommt.

![Ordner einordnen](collect-folder 40%)

## Eigenschaften und Tags {#fh-props}

Der Knopf mit dem Etikett :icon-tag: über dem geöffneten Dokument zeigt, was Fundus darüber weiß. In der Liste [wählst du die Karte aus](#fh-select) und tippst unten auf **Eigenschaften**.

![Eigenschaften einer Rechnung](properties 42% right)

„Automatisch“ heißt: Das hat Fundus selbst erkannt. Stimmt etwas nicht, ändere es einfach. Deine Angabe gilt dann, auch wenn Fundus die Datei neu liest.

- **Tags** sind eigene Stichwörter. Die Suche findet sie und stellt solche Treffer nach vorn.
- **Art** und **Absender** erkennt Fundus an der ersten Seite. Der Absender steht in der kleinen Zeile über dem Adressfeld; fehlt sie, ist es, wessen Webadresse im Briefkopf steht, sonst der Name über Straße und Ort. Überschriften wie „Vollmacht“, Monate und Straßen sind kein Absender; findet Fundus keinen Namen, bleibt er offen. Bei ausgedruckten Mails zählt die Zeile „Von“, bei Word-Briefen, wer unterschrieben hat. Trägst du Absender oder Betreff selbst ein, findet die Suche auch diese Wörter.
- **Empfänger** steht bei PDFs dabei, mit der Stelle, von der er stammt: Adressfeld, Kontoinhaber oder Patient. Findet Fundus kein Adressfeld, steht dort „offen“. Auch unter dem Absender steht die Stelle. Bei Kontoauszügen und Kreditkartenabrechnungen kommt das **Konto** mit seinem Inhaber dazu. Danach sortiert Fundus auch die Ablage.
- **Ablage** zeigt, wo das Dokument einsortiert ist. ⇄ ordnet es um, × nimmt es heraus.
- **Am neuen Ablageort** verschiebt innerhalb der Ablage, **Zusätzlich** legt es an beiden Stellen ab.

Die Datei selbst ändert Fundus dabei nicht.

### Für mehrere auf einmal

Sind mehrere Karten ausgewählt, gilt der Dialog für alle zusammen:

![Eigenschaften für mehrere Einträge](select-props 50%)

- Wo sich die Einträge unterscheiden, steht **Verschiedene – bleibt so**. Geändert wird nur, was du anfasst.
- Ein gestrichelter **Tag** gehört nur zu einigen, die Zahl sagt, zu wie vielen. Antippen gibt ihn allen, noch einmal antippen nimmt ihn allen weg.
- Ein **Ordner** steht für alle Dateien darin, auch in Unterordnern. Wie viele es sind, steht oben.
- Geschrieben wird erst mit **Auf 3 anwenden**.

## Erfassen {#fh-collect}

Der runde Knopf :icon-plus: nimmt Neues auf. Wähle oben die Art, dann den Ordner und auf Wunsch ein paar Tags:

| Art | Was daraus wird |
|---|---|
| Notiz | ein eigener Text, mit Überschriften, Listen und Bildern |
| Link | eine Webadresse, der Text der Seite wird mitgesucht |
| Auswahl | ein Stück Text, das du von irgendwo kopiert hast |
| Vereinfachte Seite | eine Webseite mit Text und Bildern, ohne Menüs und Werbung |
| Ganze Seite | die Webseite mit allem, nur ohne Menüs, Fußzeile und Teilen-Knöpfe |
| Dokument | Dateien von deinem Gerät, als Original oder umgewandelt |
| Fotos | ein Clip mit deinen Bildern, mit Datum und Ort |
| Ordner einordnen | ein vorhandener Ordner kommt in die Ablage |

### Eine Notiz schreiben

**Notiz** wählen, schreiben, **Erfassen**. Ohne eigenen Titel nimmt Fundus den Anfang der Notiz.

![Eine neue Notiz](collect-note 38%)

### Eine Webseite sichern

**Vereinfachte Seite** wählen und die Adresse einfügen. Fundus holt die Seite und legt sie als Clip in deine Nextcloud. Im leeren Feld **Titel** steht grau, wie der Clip heißen wird. Schreibst du etwas hinein, gilt dein Titel. Verschwindet sie später aus dem Internet, hast du sie noch. Ein Clip nimmt bis zu 200 Bilder auf. Am Ende steht, wie viele darin sind; was nicht hineinpasst oder nicht zu laden war, bleibt eine Webadresse.

![Eine Webseite erfassen](collect-page 38%)

Musst du auf der Seite angemeldet sein, nimm lieber [Fundus+](#fh-plus). Oder kopiere den Artikel und füge ihn bei **Inhalt einfügen** ein.

### Dokumente hochladen

**Dokument** wählen, dann **Dateien wählen …** Du kannst gleich den passenden Ablageordner mit angeben.

![Dokumente hochladen](collect-document 38%)

> **Am Computer geht es schneller:** Zieh Dateien, Bilder, einen Link oder markierten Text auf das Fundus-Fenster. Die passende Art ist dann schon gewählt.

Neues findest du nach wenigen Sekunden in der Suche.

### MiniMark, der Editor in Fundus {#fh-minimark}

Zum Schreiben bringt Fundus **MiniMark** mit. Du musst nichts installieren. Beim Erfassen übernimmt es diese Aufgaben:

| Art | Was MiniMark macht |
|---|---|
| Notiz | Du schreibst wie in einer Textverarbeitung: Überschriften, Listen, Checklisten, Tabellen, Links und Bilder. |
| Dokument mit **In Clip umwandeln** | Aus Word-, PDF- und Webseiten-Dateien wird ein Text, den du vor dem Erfassen noch ändern kannst. |
| Fotos | Unter die Bilder kannst du gleich etwas schreiben. |

Auch gespeicherte Notizen und Clips liest und bearbeitest du in MiniMark. Sie sind ganz normale Markdown-Dateien (`.md`), die viele andere Programme lesen können.

**MiniMark gibt es auch ohne Fundus**, kostenlos und ohne Anmeldung:

- **Im Browser:** [minimark.jofabry.de](https://minimark.jofabry.de) öffnen und losschreiben. In Chrome und Edge lässt es sich über das Symbol in der Adressleiste als App installieren und läuft dann auch ohne Internet.
- **Als Programm für Mac, Windows und Linux:** auf derselben Seite auf das Zahnrad, dann auf **Downloads …** Es öffnet Notizen per Doppelklick.

Dort kann MiniMark mehr als in Fundus, zum Beispiel mit mehreren Tabs arbeiten, übersetzen und einen KI-Assistenten nutzen.

## Webseiten mit Fundus+ erfassen {#fh-plus}

Mit Fundus+ sicherst du die Seite, die du gerade liest, mit einem Klick. Das klappt auch bei Artikeln, für die du angemeldet bist. Einrichten kannst du es unter Zahnrad :icon-gear: → Puzzleteil :icon-puzzle::

![Fundus+ verwalten](plus 48%)

**Am Computer**

1. Den Knopf **Fundus+** in die Lesezeichenleiste ziehen.
2. Eine Webseite öffnen und auf das Lesezeichen klicken.
3. Ordner und Tags prüfen, **Erfassen**.

**Auf iPhone und iPad**

1. Unter „Fundus+“ verwalten den Kurzbefehl laden und hinzufügen. Nach der Adresse deiner Nextcloud fragt er einmal.
2. In den iPhone-Einstellungen unter Apps → Kurzbefehle → Erweitert **Ausführen von Skripten erlauben** und **Teilen großer Datenmengen erlauben** einschalten.
3. In Safari auf **Teilen** und dann auf **Fundus+** tippen.

**Auf Android** ist nichts einzurichten. Sobald Fundus als App installiert ist, steht es im Teilen-Menü jeder App.

## Musik {#fh-music}

Wähle im Filter **Musik & Audio**. Die Liste zeigt deine Alben nach Interpreten, rechts springt die Buchstabenleiste weiter:

![Alben nach Interpreten](music-artist 34%)

Mit **Interpret**, **Album** und **Titel** im Filter bestimmst du, wonach geordnet und gesucht wird. Ein Tipp auf ein Album zeigt seine Stücke. Der Pfeil oben links führt zurück.

![Ein Album und der Player](music-player 65%)

Die Knöpfe unter dem Cover:

- **⏮ und ⏭** gehen zum vorigen und nächsten Stück.
- **Die beiden 15** springen 15 Sekunden zurück oder vor.
- **Der Lautsprecher** regelt die Lautstärke. Auf iPhone und iPad schaltet er nur stumm.
- **Der Stern** in der unteren Reihe spielt nur deine Favoriten. Der Stern am Cover macht das Stück zum Favoriten.
- **Die Pfeile rechts** wechseln zwischen normal, Liste wiederholen, Stück wiederholen und zufällig.

Die Musik läuft weiter, während du suchst oder etwas anderes liest. Unten erscheint dann eine kleine Leiste. Ein Tipp auf ihr Cover öffnet den Player wieder, das × beendet die Musik. Ein Tipp auf eine freie Stelle im Player zeigt das Stück in der Liste.

![Musik läuft weiter](music-bar 65%)

> **Cover fehlen?** Unter Einstellungen in Nextcloud → **Albumcover aus dem Internet** kann Fundus sie suchen, wenn der Administrator es erlaubt. Deine Dateien bleiben unverändert.

## Gescannte PDFs {#fh-ocr}

Ein Scan ist zunächst nur ein Bild. Die Texterkennung (OCR) liest ihn im Hintergrund, danach findest du ihn auch über seinen Inhalt. In der Liste trägt er das Schild **OCR**.

> **Voraussetzung:** Die Texterkennung muss auf dem Server eingerichtet sein. Das macht der Administrator einmal, siehe [Texterkennung und Video-Vorschaubilder einrichten](#fh-setup-ocr). Ohne sie findest du einen Scan nur über seinen Namen.

Der Knopf **OCR** oben im Dokument legt den erkannten Text rot über den Scan. So siehst du, wie gut er gelesen wurde:

![Der erkannte Text über dem Scan](ocr 65%)

- **Welche Ordner?** Das bestimmst du selbst, siehe [Ordner für die Texterkennung wählen](#fh-setup-myocr).
- **Dein Original** ist nicht weg. Es liegt in Nextcloud unter den Versionen der Datei.
- **Ein rotes OCR** in der Liste bedeutet: Es hat nicht geklappt, die Datei ist unverändert. Der Grund erscheint, wenn du mit der Maus darauf zeigst.
- **OCR unvollständig** bedeutet: Einzelne Seiten haben keinen erkannten Text, zum Beispiel weil sie sehr groß sind (Pläne, Karten) oder das Lesen zu lange dauerte. Welche das sind, siehst du, wenn du das Dokument öffnest und auf **OCR** tippst.
- **Lange PDFs** liest Fundus in mehreren Durchgängen. Bis alle Seiten gelesen sind, gilt das PDF als wartend.
- **Die neuesten Scans** findest du im Filter mit **OCR** und der Sortierung **Zuletzt erkannt**.

## E-Mails {#fh-mail}

Ist dein Postfach eingerichtet, stehen Mails in der Liste zwischen deinen Dateien. Im Filter zeigt **E-Mail** nur sie.

> **Noch kein Postfach?** So fügst du es hinzu: [Ein E-Mail-Postfach hinzufügen](#fh-setup-mail). Fehlt der Abschnitt in deinen Einstellungen, muss der Administrator E-Mail-Konten erst [erlauben](#fh-setup-allow).

![Eine Mail lesen](mail 65%)

- **HTML und Text** schalten zwischen gestalteter und einfacher Ansicht um.
- **Bilder aus dem Internet** lädt Fundus erst, wenn du es willst. So erfährt der Absender nicht, dass du die Mail geöffnet hast.
- **Anhänge** öffnen sich mit einem Tipp. Mails mit Anhang tragen in der Liste eine Büroklammer.
- **Der kleine Pfeil** neben dem Betreff klappt Absender, Empfänger und Datum ein.

Öffnest du eine Mail in Fundus, gilt sie auch in deinem Mailprogramm als gelesen. Neue Mails holt Fundus alle fünf Minuten.

### Mails als Dokument erfassen {#fh-mail-clip}

Soll eine Mail zu deinen Dokumenten, wähle sie in der Liste aus und tippe unten auf **Erfassen**. Das geht auch mit mehreren auf einmal. Bei einer geöffneten Mail steht **Mail erfassen** im Teilen-Menü :icon-share:. Danach bestimmst du wie bei jedem Clip Ordner, Ablageordner und Tags.

- **Die Mail** wird ein Clip wie von einer Webseite: Titel und Text mit seinen Bildern. Mailkopf und Signatur bleiben weg.
- **Beginnt die Mail mit einer Webadresse**, steht diese als Link unter dem Titel, und Fundus schlägt den Ordner nach der Webseite vor, wie beim Erfassen einer Seite. Bei mehreren Mails geschieht das, wenn alle zur selben Webseite führen.
- **Die Anhänge** werden eigene Dateien im selben Ordner. Der Clip verweist am Ende auf sie. Eine Rechnung als PDF erkennt Fundus dann wie jede andere und legt sie mit ab.
- **Bilder aus dem Internet** bleiben weg, außer du setzt den Haken dafür.
- **Dein Postfach** bleibt unverändert: Die Mail liegt weiter dort.

Hast du eine Mail in diesem Ordner schon einmal erfasst, fragt Fundus, ob es sie ersetzen soll.

### Löschen und Spam

Nach **links** ziehen und den roten Papierkorb :icon-trash: antippen löscht eine Mail. Nach **rechts** ziehen und das orange Schild :icon-spam: antippen schiebt sie in den Spam-Ordner:

![Nach rechts ziehen für Spam](phone-spam 32%)

Am Computer erscheinen dafür Knöpfe unter der Maus. Beides schaltest du einmal ein, unter Einstellungen in Nextcloud:

- **Mails in der Fundus-Liste löschen erlauben**
- beim Konto unter **Ändern** einen **Spam-Ordner** wählen

Gelöschte Mails liegen im Papierkorb deines Postfachs. Endgültig löscht Fundus nie.

## Privatbereich {#fh-private}

Manches soll nicht jeder sehen, der auf deinen Bildschirm schaut. Dateien im Privatbereich zeigt Fundus erst nach einem Passwort. Welche Ordner privat sind, legst du unter Einstellungen in Nextcloud → **Privatbereich** fest:

![Private Ordner festlegen](private-settings 60%)

Mehrere Ordner trennst du mit **;**, zum Beispiel `/Gesundheit; /Privat`. Der Knopf im Feld fügt einen weiteren Ordner hinzu.

Was in einem privaten Ordner liegt, zeigt Fundus nur im Ablageordner **Privat**. Er steht in der Ablage, solange der Privatbereich entsperrt ist. Jeder private Ordner ist darin ein Register, mit einem weiteren Register für jeden Unterordner. In der normalen Liste, in der Suche und in anderen Ablageordnern erscheinen die Dateien nicht. Zum Suchen öffne **Privat** und tippe den Begriff dort ein.

Eine einzelne Datei machst du in ihren **Eigenschaften** privat. Sie bleibt, wo sie ist, und ist nur zu sehen, solange der Privatbereich entsperrt ist.

**So siehst du sie wieder:** Tippe im Filter auf **Privat** mit dem Schloss :icon-lock::

![„Privat“ im Filter](private-filter 38%)

Gib dein Passwort ein und tippe auf **Entsperren**:

![Den Privatbereich entsperren](private-ask 28%)

Fundus öffnet jetzt den Ablageordner **Privat**. Über der Liste steht ebenfalls „Privat“, das × daran sperrt sofort wieder. Sonst sperrt sich der Bereich von selbst, wenn du Fundus eine Weile nicht benutzt. In beiden Fällen verschwindet alles Private sofort aus Liste und Betrachter.

![Der Privatbereich ist offen](private-open 42%)

> **Wichtig:** Der Privatbereich gilt nur in Fundus. In der Dateien-App von Nextcloud sind die Dateien weiter zu sehen.

> **Passwort vergessen?** In denselben Einstellungen auf **Passwort vergessen …** Mit deinem Nextcloud-Passwort legst du ein neues fest.

## Teilen und Drucken {#fh-share}

Der Knopf :icon-share: zeigt, was mit einem Dokument möglich ist.

![Teilen](share 46% right)

- **Die Datei** senden oder auf dem Gerät speichern.
- **Drucken:** Am Computer öffnet sich gleich der Druckdialog. Auf iPhone und iPad öffnet sich das Teilen-Fenster, dort „Drucken“ wählen.
- **In Nextcloud öffnen** zeigt die Datei in der Dateien-App.
- **Link senden:** „Öffentlich“ kann jeder ohne Anmeldung öffnen, „Intern“ nur, wer sich an deiner Nextcloud anmeldet.

Bei einem öffentlichen Link fragt Fundus, wie lange er gelten soll: 1, 2, 7 oder 30 Tage oder unbegrenzt (∞). Ist die Zeit um, lässt er sich nicht mehr öffnen.

## Einstellungen {#fh-settings}

Das Zahnrad :icon-gear: oben links öffnet die Einstellungen der App:

![Einstellungen der App](settings 34%)

| Eintrag | Wozu |
|---|---|
| Fundus in Nextcloud öffnen | zur Fundus-Seite in Nextcloud. Bist du schon dort, steht hier **Fundus im Browser öffnen/installieren** |
| Einstellungen in Nextcloud | Ablageordner, Texterkennung, E-Mail-Konten, Privatbereich, Ortsnamen, Albumcover, was Fundus einliest |
| :icon-puzzle: | Fundus+ einrichten |
| :icon-help: | diese Hilfe; du kannst sie mit der Lupe :icon-find: durchsuchen und über :icon-share: drucken |
| :icon-logout: | abmelden (auf der Fundus-Seite in Nextcloud meldest du dich über dein Profilbild ab) |
| Sprache | automatisch, Deutsch oder Englisch |
| Design | wie das Gerät, immer hell oder immer dunkel |
| Thema | Farben und Formen: Fundus, Nextcloud, Apple, Android oder Windows. **Automatisch** nimmt das Thema deines Geräts, unter Linux „Fundus“. Das Fenster von Fundus+ übernimmt Design und Thema, auch in einem anderen Browser |
| Zoom (nur iPhone und iPad) | alles größer oder kleiner |
| Position der Liste | links oder rechts vom Dokument |

Die Fundus-Seite in Nextcloud zeigt dieselbe App wie auf dem Handy oder im Browser, nur mit der Leiste von Nextcloud darüber. Sie zeigt sich immer im Thema „Nextcloud“ in den Farben deiner Nextcloud. Hell oder dunkel merkt sie sich getrennt von der App.

**Was Fundus einliest** steht ganz unten unter **Einstellungen in Nextcloud**:

- **Dateien neu einlesen** bringt die Suche auf den neuesten Stand. Das ist nur nötig, wenn etwas fehlt.
- **Diese Dateien nicht einlesen** legt fest, was Fundus auslassen soll, ein Muster pro Zeile.

## Tasten am Computer {#fh-keys}

| Taste | Wirkung |
|---|---|
| ↑ ↓ | in der Liste von Eintrag zu Eintrag, im Dokument scrollen. Es gilt, wo der Mauszeiger steht |
| Enter | den markierten Eintrag öffnen |
| Esc | schließt, was zuoberst liegt: Auswahlmenü, Dialog, Dokument, zuletzt die Auswahl mehrerer Karten; eine ausgeblendete Liste kommt wieder |
| ← → | voriger und nächster Eintrag der Liste; im Musik-Player voriger und nächster Titel |
| Leertaste | Musik oder Video starten und anhalten, im Dokument eine Seite weiter |
| ⌘F oder Strg+F | in der Liste ins Suchfeld, im Dokument darin suchen |
| ⌘S oder Strg+S | die Notiz sichern |
| ⌘P oder Strg+P | drucken |

## Wenn etwas nicht klappt {#fh-good}

**Eine Datei wird nicht gefunden.**
Sieh zuerst über die Liste: Steht dort „ohne E-Mail“, „ohne OCR“ oder ein anderer Filter? Ein × nimmt ihn weg. Neue Dateien brauchen außerdem ein paar Minuten, bis Fundus sie gelesen hat.

**Ein Scan wird nur über den Namen gefunden.**
Die Texterkennung hat ihn noch nicht gelesen, sein Ordner ist ausgenommen, oder sie ist auf dem Server [nicht eingerichtet](#fh-setup-ocr). Ob noch Scans warten, zeigt der Fortschritt über der Liste.

**Ein privates Dokument fehlt.**
Der Privatbereich ist gesperrt. Im Filter auf **Privat** tippen.

**Es fehlt ein Dokument in der Ablage.**
Sieh im **Eingang** nach und ordne es von dort ein.

**„Erfassen fehlgeschlagen – ist ein Werbeblocker aktiv?“**
Schalte den Werbeblocker für die Adresse deiner Nextcloud aus und versuche es noch einmal.

**Eine Webseite bleibt in Fundus leer.**
Manche Seiten lassen sich nicht in andere einbetten. Wähle im Teilen-Menü **Im Browser öffnen**.

**Oben steht „Der Zwischenspeicher des Servers ist fast voll“.**
Bitte sag deinem Administrator Bescheid. Mails und Texterkennung machen von selbst weiter, sobald wieder Platz ist.

**Ein Schalter ist grau.**
„Vom Administrator abgeschaltet“ heißt: Nur er kann ihn freigeben.
