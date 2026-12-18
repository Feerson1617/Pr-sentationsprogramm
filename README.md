# Folio

**Folio 1.0.0 für macOS auf Apple Silicon.** [App und Prüfsumme herunterladen](https://github.com/Feerson1617/Pr-sentationsprogramm/releases/tag/v1.0.0)

Die App ist lokal signiert (Ad-hoc-Signatur) und nicht von Apple notarisiert. Vor dem Austausch Folio beenden und die vorherige App sichern. Der Speicherort der Materialbibliothek bleibt erhalten. Der separate Web-Prototyp gehört nicht zum Mac-Paket.

Für 1.0.x sind Fehlerkorrekturen vorgesehen, für 1.x.0 fachlich begründete Erweiterungen und für 2.0.0 grundlegende Weiterentwicklungen.

Verdeckte Texte und Formen beginnen im Vortrag als kleines Auge. Ein Tipp zeigt die Antwort. Eigene Unterrichtsbilder und Farben stehen über Präsentationen hinweg bereit. [Bedienung](docs/Bedienung.md) · [Prüfbericht](docs/Pruefbericht.md) · [Prüfung mit dem eigenen iPhone](docs/Kamera-Erprobung.md)

Im Editor fügt **⌘V** Bilder und Screenshots ein. In der Miniaturleiste erweitert **⌘-Klick** die Auswahl, **Umschalt-Klick** markiert einen Bereich. Über das Kontextmenü lassen sich die Folien gemeinsam verschieben, kopieren, duplizieren, exportieren oder löschen. Nach dem Kopieren kann die Zielpräsentation über die Materialbibliothek geöffnet werden. Unter Linux und Windows entspricht **Strg** der Befehlstaste. Für Gestaltungseigenschaften im Kontextmenü zuerst **Format aufnehmen** und beim Zielelement **Format anwenden** wählen.

In der Desktopfassung können Lehrkräfte lokale Webanwendungen aus HTML-Dateien, Projektordnern und ZIP-Paketen in die Materialbibliothek aufnehmen. In der laufenden Präsentation öffnet **Plus → Anwendung** dieselbe Sammlung. Folienübergreifende Modelle behalten beim Wechsel der Folie ihren Zustand. Für itslearning liegt ein eigenständiges SCORM-1.2-Pilotpaket zur Erprobung auf Schul-iPads vor. [Anwendungen](docs/HTML-Anwendungen.md) · [SCORM-Pilot](docs/SCORM.md) · [Prüfbericht](docs/Pruefbericht.md)


Folio ist ein lokales Präsentationsstudio für den Unterricht. Beim ersten Start öffnet sich die fünfseitige Beispielpräsentation **Licht und Schatten**. Alle Bilder, Schriften für das Beispiel und PDF-Werkzeuge sind im App-Paket enthalten.

## Unterrichtsmaterial wiederverwenden

- **Vorlage speichern.** Im Kontextmenü einer Miniatur **Als Vorlage speichern** wählen. Name und Kategorie sind später änderbar.
- **Vorlage einsetzen.** In der Zielpräsentation **Materialbibliothek → Eigene Vorlagen** öffnen oder das Folienkontextmenü nutzen. **Einfügen** setzt eine bearbeitbare Kopie hinter die aktuelle Folie. Unter **Verwalten** lässt sich die Vorlage mit dem aktuellen Folienstand aktualisieren.
- **Gestaltung festlegen.** Auf freie Folienfläche klicken und rechts **Präsentationsvorgaben** öffnen. Schrift, Größe, Farben und Kontur gelten ab der nächsten Neuanlage. **Auf bestehende Folien übertragen** wirkt mit einem Klick auf den Bestand und lässt sich mit einem Undo zurücknehmen.
- **Folien verlinken.** Ein einzelnes Element auswählen und rechts unter **Folienlink** das Ziel wählen. In Live ohne Werkzeuge springt die Schaltfläche mit dem Kettensymbol zur Zielfolie. Der Rest des Elements behält seine übliche Bedienung.
- **Tabellenbereiche einfügen.** Eine Zelle auswählen und **⌘V** drücken. Folio verwendet die Zeilen und Zellen einer mitgelieferten HTML-Tabelle oder liest Text mit Tabulatoren und geschützten Zellinhalten. Einfügen verändert nur den Zelltext. Ein Doppelklick öffnet den Texteditor für die einzelne Zelle.

## Dateien, Gruppen und Tafel bedienen

Bilder, PDFs und in der Desktopfassung auch lokale HTML-Dateien, Projektordner oder ZIPs direkt auf die gewünschte Stelle der Folie ziehen. Weitere gemeinsam abgelegte Elemente erscheinen leicht versetzt. Bei mehrseitigen PDFs lassen sich Seiten als Elemente oder neue Folien übernehmen. Eine Ablage lässt sich mit **⌘Z** gemeinsam zurücknehmen.

Von einer freien Stelle einen Auswahlrahmen aufziehen. **Umschalt-Klick** oder **⌘-Klick** erweitert die Auswahl. **⌘G** gruppiert, **⌘⇧G** löst die Gruppe. Die vier Eckgriffe skalieren die Auswahl proportional. Die Seitengriffe verändern Breite oder Höhe. **⌘C**, **⌘V** und **⌘D** funktionieren auch bei gemischten Gruppen. Beim Verschieben rastet der gemeinsame Rahmen an Folie und sichtbaren Objekten ein. **Alt** erlaubt die freie Positionierung.

**Zeichnen** im Editor oder das Stiftsymbol in der Live-Präsentation öffnet die Tafel. Stift und Textmarker erzeugen bearbeitbare Striche. Der Radiergummi entfernt getroffene, frei bearbeitbare Striche, der Laser zeigt vorübergehend auf eine Stelle. **Auswählen** gibt die Eingabe wieder an Folienelemente und Anwendungen. Unter **Gestalten → Einblenden** legt die Schrittnummer fest, wann ein Element erscheint. Die gleiche Zahl blendet mehrere Elemente gemeinsam ein. **Bild ab/auf** durchläuft Schritte und Folien, **B** oder **.** dunkelt die Präsentation ab. Ein Tipp auf die dunkle Fläche holt sie zurück.

## Unterrichtsmedien, Tabellen und Verbindungen

**Medien** fügt eigene Audio- und Videodateien ein. Eine Datei lässt sich auch aus dem Finder auf ihre Folienposition ziehen. Die Mac-App prüft den Dateikopf und lässt den installierten Decoder die ersten Daten lesen. Für den geprüften Einstieg eignen sich MP4 mit H.264 oder WAV mit PCM. Die Wiedergabe beginnt mit einem Klick auf den Dateinamen. Die nativen Bedienelemente steuern Pause, Position und Lautstärke. Der kleine Rücksprung setzt die Position auf den Anfang. In den Eigenschaften stehen Wiederholung, globale Platzierung und bei Videos Maximieren zur Verfügung. Beim Verlassen einer Folie endet die lokale Wiedergabe. Globale Medien laufen beim Folienwechsel weiter. Ausblenden, Abdunkeln und Sitzungswechsel beenden die betreffende Wiedergabe. Erneutes Anzeigen startet sie erst auf Wunsch. Das PDF enthält den Dateinamen.

**Tabelle** fügt mit einem Klick eine 3×3-Tabelle ein. Innere Trennlinien ziehen, am Plus eine Zeile oder Spalte einfügen und über die Randmarken auswählen, duplizieren, verteilen oder löschen. Ein Doppelklick oder Doppeltipp bearbeitet die Zelle, Eingabe übernimmt den Text und Umschalt-Eingabe fügt einen Zeilenumbruch ein. Einen Bereich aus einer Tabellenkalkulation mit Tabulatoren und Zeilenumbrüchen in eine ausgewählte Zelle einfügen. Die Tabelle wächst bis 64 × 64 Zellen. Die Seitenleiste regelt Breite, Höhe, Zellfarbe, Ausrichtung, Schrift und Rahmen. Über den kleinen Griff lässt sich die Tabelle bewegen. Zellen bleiben auch in der Live-Präsentation direkt bearbeitbar.

Unter **Form** eine **Linie** oder einen **Pfeil** anlegen. Die runden Endpunktgriffe auf die gewünschte Stelle eines Zielobjekts ziehen. Ein Zug auf freien Folienraum löst die Bindung. Unter **Verlauf** und **Pfeilspitze** stehen gerade oder rechtwinklige Verbindungen und die Richtung zur Wahl. Beim Kopieren mehrerer verbundener Objekte bleiben die Bindungen innerhalb der Kopie erhalten.

Bei der **Dokumentenkamera** zeigt das Einstellungsmenü auf Wunsch die verfügbaren Videoeingänge. Der Knopf **Bild einfrieren** beendet die Übertragung und hält das Bild flüchtig für die laufende Sitzung. Nur **Als Bild übernehmen** speichert es im Projekt.

## Start auf dem Mac

Auf dem Entwicklungs-Mac öffnet der Finder-Alias **Folio – Entwicklung** auf dem Desktop die aktuelle native App. Am Ende jeder Runde baut und prüft `npm run mac:entwicklung` die App, tauscht sie am festen Speicherort aus und erneuert den Alias. Materialbibliothek und Benutzerprofil bleiben am bisherigen Ort.

Das Entwicklungs-ZIP enthält unter `macOS/Folio.app` die für Apple Silicon gebaute App. ZIP entpacken und die App öffnen. Die Entwicklungsfassung ist ad hoc signiert. Für die Verteilung mit Apples Freigabe über Gatekeeper steht die Developer-ID-Signierung und Notarisierung noch aus.

Für den Start aus dem Quellcode werden Node.js ab 22.12 und npm benötigt. Im Projektverzeichnis ausführen:

```sh
npm ci
npm start
```

Der erste Aufruf lädt die Entwicklungsabhängigkeiten und die passende Electron-Laufzeit. Spätere Desktopstarts mit vorhandenem Build sind offline über `npx --no-install electron .` möglich. Für die Entwicklung im Browser startet `npm run dev` den lokalen Server. Browser und Desktop führen eigene lokale Bibliotheken. Eine neue Apple-Silicon-App entsteht mit `npm run mac` unter `release/Folio-darwin-arm64/`.

Die [lokale Entwicklungsanleitung](docs/Lokale-Entwicklung.md) enthält die getesteten Befehle für den Mac, die zusätzlichen Testwerkzeuge und den SCORM-Piloten.

## Eine Unterrichtsstunde durchführen

1. Im **Editor** eine Folie unten im Miniaturstreifen auswählen. Über die rechte Seitenleiste Text, Formen, Bilder oder einen Countdown hinzufügen. Ein Doppelklick bearbeitet Text auf der Folie. Die Eigenschaften rechts ändern Gestaltung und Position. Über **Materialbibliothek → Neu** eine eigene Präsentation anlegen.
2. **Live präsentieren** startet die **Live-Präsentation** mit einer eigenen Arbeitskopie. Bei geschlossener Werkzeugleiste durchlaufen die Pfeiltasten Einblendschritte und Folien. Das kleine Plus am unteren Rand oder die Taste **T** öffnet die Werkzeuge. Die Taste T schließt sie auch wieder. Bei geöffneter Leiste lassen sich Elemente auswählen, verschieben und bearbeiten. Bei geschlossener Leiste bleiben Timer, Kamerabedienung und laufende Anwendungen direkt erreichbar. Mit dem Schloss in den Eigenschaften die Gestaltung einzelner Elemente schützen.
3. Den Countdown am mittleren rechten oder linken Griff breitziehen. Die vier Eckgriffe vergrößern oder verkleinern ihn proportional. Sobald beide Zeitspalten genügend Platz haben, stehen über und unter Minuten und Sekunden eigene Tasten. Tippen ändert die Restzeit um eine Minute oder Sekunde. Gedrückthalten wiederholt den Schritt. Start, Pause und Zurücksetzen sitzen am Ring. Bei kleinem Widget öffnet Tippen auf die Zeit eine vergrößerte Bedienfläche.
4. Über das Monitor-Symbol das zusätzliche Referentenfenster öffnen und auf den gewünschten Bildschirm ziehen. Aktuelle Folie, Vorschau, Notizen und Navigation gehören zur laufenden Sitzung.
5. Über den Ausgang unten oder **Esc** beenden. **Übernehmen** aktualisiert das Original. **Verwerfen** öffnet den vorbereiteten Stand. **Als Unterrichtsfassung speichern** legt eine eigenständige Präsentation an. Bei Systemvollbild kann der erste Druck auf Esc zunächst das Vollbild verlassen.

Der Folienstreifen und die Seitenleiste lassen sich vollständig einklappen. Ihre Schaltflächen zum Wiederöffnen stehen oben rechts. Ziehen sortiert Miniaturen um. Ein Rechtsklick oder längeres Berühren einer Miniatur öffnet ihre Folienaktionen. Auf einem Element öffnen dieselben Gesten die individuelle Ebenensteuerung. Ebenenbefehle stehen im Objektkontextmenü. Ein Klick auf den Projektnamen oben benennt die Präsentation um.

## Dateien und PDF

Die Desktopfassung speichert eigenständige Präsentationsdateien im gewählten Materialordner. Beim ersten Start übernimmt sie bestehende IndexedDB-Daten nach einer unabhängigen Sicherung. Unter **Materialbibliothek → Bibliotheksordner und Sicherungen** lassen sich der Ordner wechseln und eine gesamte Sammlung sichern oder wiederherstellen. Der Ordner kann auf der lokalen Platte oder in iCloud Drive liegen. Der Speicherindikator meldet den lokalen Schreibstatus. Die Browserfassung verwendet weiterhin die Bibliothek ihres Browserprofils. [Anleitung zu Speicherung, Migration und Gerätewechsel](docs/Speicherung.md)

Unter **PDF** einzelne Seiten oder ein ganzes Dokument als neue Folien oder frei platzierbare Elemente einfügen. Beim erneuten Export kann Electron Originalseiten und Folio-Inhalte in ihrer Ebenenreihenfolge zusammensetzen. **PDF exportieren** steht auch direkt an der Präsentation in der Bibliothek zur Verfügung. Im Browser den Chromium-Druckdialog verwenden. [Schriften, PDF-Qualität und Ersatzdarstellung](docs/Schriften-und-PDF.md)

## Dokumentation und Prüfungen

- [Direkte Tabellenbedienung, Tastaturwege und Klickmessung](docs/Bedienung.md)
- [Soll-Ist-Matrix aller Entwicklungsaufträge](docs/Soll-Ist-Matrix.md)
- [Start des eigenständigen Browserprüfpakets](docs/Browserstart.md)
- [Funktionsumfang und nächste Entwicklungsschritte](docs/Entwicklungsstand.md)
- [Dokumentenmodell, Sitzungszustand und Widget-Layout](docs/Architektur.md)
- [Verbindlicher Integrationsplan für HTML-Anwendungen](docs/HTML-Anwendungen.md)
- [Interaktiver SCORM-Export und Abnahme in itslearning](docs/SCORM.md)
- [Machbarkeit der Mobilgeräteanbindung](docs/Mobilgeraete.md)
- [Prüfbericht und offene Gerätetests](docs/Pruefbericht.md)
- [Transportables Beispielprojekt](public/examples/Licht-und-Schatten.folio)

```sh
npm test
npm run build
npm run test:ui
npm run test:layout
npm run test:desktop
npm run test:camera
npm run test:validation
npm run test:timers
npm run test:roundtrip
npm run test:grundlagen
npm run test:tafel
npm run test:tafel-last
npm run test:wiederverwendung
npm run test:tabellenbedienung
```

Die Browserprüfung verwendet Chromium und FFmpeg und schreibt PDFs, Laufzeitbilder und eine Bildschirmaufnahme nach `evidence/`. Unter Linux wird Chromium unter `/usr/bin/chromium` gesucht. Auf anderen Systemen `CHROMIUM_PATH` auf die lokale ausführbare Chrome- oder Chromium-Datei setzen. Für den Desktoptest muss eine Electron-Laufzeit installiert sein (`npx --no-install install-electron` oder `ELECTRON_PATH`). Der Desktoptest verwendet ein isoliertes Testprofil.

## Objekte und Dokumentenkamera

Die Eckgriffe skalieren den Rahmen proportional. Die Schriftgröße in Textfeldern und Formen bleibt an allen acht Griffen erhalten. Seitengriffe schneiden gewöhnliche Bilder zu und ändern bei anderen Elementen die entsprechende Dimension. Beim Ziehen bleibt die gegenüberliegende Seite oder Ecke fest, auch nach einer Drehung. Alt löst die magnetische Ausrichtung für den aktuellen Zug. Rückgängig nimmt den ganzen Zug zurück.

In der Live-Präsentation öffnet **Plus → Kamera** die Dokumentenkamera. **Livebild starten** fordert die Freigabe des Videoeingangs an. **Bild einfrieren** hält das Bild im Arbeitsspeicher. Auch nach **Livebild beenden** lässt es sich drehen und zuschneiden. Erst **Als Bild übernehmen** fügt es als reguläres Bild in die Präsentation ein. Für Einzeichnungen stehen Stift und Marker der Tafel bereit. [Gerätewahl und lokaler Mobilgeräteprototyp](docs/Mobilgeraete.md)
