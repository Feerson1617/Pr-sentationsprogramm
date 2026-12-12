# Folio · Soll-Ist-Matrix

## Persönliche Erprobung 0.9.6

| Soll | Umsetzung | Prüfweg |
| --- | --- | --- |
| Verdeckter Beginn, eine Berührung, flüchtiges Undo | Vor dem Aufdecken wird nur das Auge gezeichnet. PDF und Vorlagendaten behalten den Originalinhalt. | Native Unterrichtssitzung mit bestehendem Dokument, Folienwechsel und Neustart |
| Automatische Listen, konstante Schriftgröße | Gemeinsames HTML, hängender Einzug, textabhängige Mindestmaße und automatisches Wachstum | Tastatureingabe im Mac-Fenster und Griffprüfungen |
| Kompakte Eigenschaften, erreichbares Kontextmenü | Formgestaltung in der Seitenleiste, Einblendschritte und Links im Objektmenü | Sekundärklick, Control-Klick, simulierte Touchereignisse |
| Innenränder und gleiche Lücken | 5 % der kürzeren Folienseite als gemeinsamer Innenrand. Sechs Bildschirmpixel Fangtoleranz, Alt löst die Bindung. | Einzeln und gemischte Auswahl |
| Persönliche Bilder und Farben | Bibliotheksgebundene Sammlung, gesicherte Originale, separate Dokumentressourcen | Isolierte Bibliothek, Neustart und Wiederherstellung |
| Nichtdestruktiver Bildzuschnitt | Seiten verschieben die Ausschnittgrenze, Ecken skalieren proportional | Geometrische Prüfungen mit Drehungen, native Griffbedienung |
| Dokumentenkamera | Quellauflösung, Unterbrechungssignale, flüchtige Standbilder und bewusste Übernahme | Synthetischer Videoeingang im nativen Programm. Echte iPhone-Pause und Detailgewinn offen |


## Nachkorrektur 0.9.5

| Soll | Umsetzung | Abnahme |
| --- | --- | --- |
| 094-05 · Vollständig fehlende X-Messwerte | Vorbereitete Koordinaten behalten ihre Rolle. Die Zuordnung bietet Zeit als numerisches X und Temperatur als Messreihe an. | Unveränderter Originaltest vor und nach der Korrektur. Native Linien- und Punktdiagramme mit beiden Spaltenreihenfolgen, leeren Zellen und Fehlwertmarkierungen. |
| Spätere Messungen und Bestandsschutz | Die Zeilen bleiben mit den ursprünglichen Spalten verbunden. Vollständige eindeutige Daten benötigen keine Bestätigung. | In der nativen App zunächst null Punkte, anschließend einer, zwei und drei. Der mittlere Zeitpunkt 1,5 von 10 Minuten liegt bei 15 % der X-Spanne. Vollständiges Vergleichsdiagramm in zwei Klicks. |

## Nachkorrektur 0.9.4

| Soll | Umsetzung | Abnahme |
| --- | --- | --- |
| 093-06 · Numerische Gruppenkennungen | Die Kennung belegt die Kategorieachse. Die Zeitwerte bleiben die Messreihe. | Die bisherige App zeichnet die Werte 1 und 2 zu 12 und 15. Die korrigierte App zeichnet 12 und 15 Sekunden zu Gruppe 1 und 2. |
| 093-07 · Buchstaben und vertauschte Spalten | Eindeutige Gruppenvergleiche benötigen zwei Klicks ab ausgewählter Tabelle. | Gruppen A/B, Probe und Ort in der nativen App geprüft. Kein Zuordnungsdialog bei diesen Vergleichen. |
| Reale Koordinaten und vorbereitete Reihen | Diagrammtyp, Kategorien, Daten, Einheiten und Achsenüberschriften bestimmen gemeinsam die Zuordnung. | Im nativen Diagramm liegt die mittlere Probennummer auf 50 % der X-Spanne, der mittlere Messzeitpunkt bei 15 %. Die noch leere Messreihe B bleibt gebunden. |
| Mehrdeutigkeit und Bestandsschutz | Die kompakte Zuordnung bleibt verfügbar. Vorhandene Diagramme behalten ihre Bindungen. | Modellprüfungen für Spaltenreihenfolgen, mehrere plausible Größen, XY-Diagramme, Fehlwerte, Einheiten und die Aktualisierung verknüpfter Tabellen. |

## Nachkorrektur 0.9.3

| Soll | Umsetzung | Abnahme |
| --- | --- | --- |
| 092-08 · Klassen vollständig darstellen | Kategoriale Linien verwenden Beschriftungen als Text. Die automatische Achse erkennt Zahlenintervalle. Numerische Achsen und XY prüfen weiterhin die Koordinaten. | Drei Altersklassen mit den Messwerten 4, 7 und 3 im nativen Fenster. Zusätzliche Modellfälle für Jahresbereiche, typografische Striche, gemischte Kategorien und ungültige Y-Werte. |
| 092-09 · Messspalten mit Fehlwerten erhalten | Überschriften und Einheiten bestimmen die Vorauswahl mit. Die Zeit bleibt X, A und B bleiben Messreihen. Eine reine Notiztabelle bietet keine Messreihe als Vorgabe an. | Vier unabhängige Fehlwertvarianten. Später eingetragene Null im laufenden nativen Unterricht. |
| 092-10 · Verbleibende Messwerte anzeigen | Nach Wegfall der letzten Auswahl werden kompatible Reihen automatisch sichtbar. | Verknüpfte und eigenständige Grafik, Einheitenwechsel, Undo/Redo, Neustart und frühere Version als Arbeitskopie. |
| Verspätete Vollbildantwort | Der abgebrochene Start wird aufgeräumt. Die spätere Antwort kann neuere Vollbildbefehle nicht zurücknehmen. | Vier im nativen Prozess gesteuerte Antwortfolgen, jeweils mit Prüfung des tatsächlichen macOS-Fensterzustands. |

## Stabilisierung 0.9.2

| Anforderung | Ergebnis | Nachweis |
| --- | --- | --- |
| 091-11 · Zeichenfläche | Gemeinsames Layout für alle vier Typen, Mindesthöhe und PDF. Auswahl großer Datenbestände direkt im Datenfeld. | 189 negative Rechteckmaße im nativen Ausgangsbeispiel, danach keines. Modellvergleich bis 63 Reihen und von 220 bis 1280 Einheiten Breite. |
| 091-12 · X-Achse | Gemischte Kategorien einschließlich Kontrolle bleiben erhalten. Die bewusste Skalenwahl bleibt bestehen. Ungültige numerische Koordinaten sind nachvollziehbar. | Native Anzeige mit drei Messpunkten statt zwei. Modellfälle mit fehlenden, ungültigen und explizit numerischen X-Werten. |
| 091-13 · Kopfzeile | Die erste Zeile bleibt bei mehrdeutigen Angaben standardmäßig eine Datenzeile. Zuordnung ist unmittelbar änderbar. | Native Zuordnung für „Kontrolle / nicht gemessen“. Zwei-Klick-Erstellung mit eindeutigen Messüberschriften. |
| 091-14 · Leere Messreihe | Vorbereitete Messreihen bleiben gebunden. Notizen und unbenutzte Spalten werden getrennt behandelt. | Zwei native Live-Diagramme, Eintragen, Undo/Redo, Neustart, frühere Sicherung als Kopie und Modelltest der Quellenkopie. |
| 091-15 · Einheitenwechsel | Sichtbare Anzahl und Einheit stehen bei eingeschränkter Auswahl auf der Grafik und im PDF. | Positiver Solltest und durchsuchbarer PDF-Text zu g und kg. Das unveränderte historische Gegenbeispiel schlägt erwartungsgemäß fehl. |
| Live-Start | Begrenzte technische Vorbereitung, Abbruch, bestätigter nativer Vollbildwechsel. | Zwölf von zwölf Zyklen mit 324 Projekten. Kontrollierte Fehler lassen Editor, Neustart und Speichern wieder zu. Ursache des historischen Einzelereignisses bleibt offen. |
| macOS-Hinweise | Native Tooltipfenster zeigen passende Beschriftungen und verschwinden nach Verlassen. | Drei fotografierte Fenster der isolierten Test-App. Physische Touch-, Projektor- und Schul-LMS-Abnahme bleibt separat. |

## Stabilisierung 0.9.1

| Anforderung | Stand | Nachweis oder Grenze |
| --- | --- | --- |
| 090-11 und 090-12, Größenänderung und Import | A | Alle Griffe, Drehungen, Gruppen, Fangziele und Vorlagen im Modell. Im nativen Fenster blieben Vorschau und Endgröße am gedrehten Westgriff identisch. Import mit 80 × 50 ergab 220 × 160. |
| 090-13 und 090-14, Quellen und Zuordnung | A | Gelöschte Überschrift, lokale Umbenennung und Undo im nativen Fenster. Die erste Probe mit „fehlt“ bleibt eine Datenzeile. Wechsel zwischen °C und g am selben Objekt geprüft. |
| 090-15, Typwechsel | A | Nativer X-Abstand 0,15 für den mittleren Messpunkt. Bewusst kategorialer Abstand 0,5 blieb erhalten. Alle Typwechsel im Modell geprüft. |
| 090-16, Legende und Nullwert | A | Sieben Reihen am Mindestmaß und im durchsuchbaren Vektor-PDF. Verschiedene Farben und Mindestkontrast mit bis zu 63 Reihen im Modell geprüft. |
| Seitenleiste, Bildzuschnitt und Unterricht | A | Gemeinsames Datenfeld über die Diagramm-Seitenleiste, Bildbytes unverändert, direkter Zuschnitt mit Undo/Redo, zwei Klicks im eindeutigen Live-Fall. |
| macOS-Tooltips | B | Button, Hilfetext und Wechsel beim Verlassen im laufenden Fenster geprüft. Die sichtbare Betriebssystem-Sprechblase bleibt auf Wunsch offen. |
| Projektion und Geräte außerhalb des Mac | B | Touch im laufenden Programm emuliert. Physische Projektion, Smartboard, iPad und Schul-LMS gesondert prüfen. |

## Runde 09

| Anforderung | Stand | Nachweis oder Grenze |
| --- | --- | --- |
| Vier Pfeiltasten nach Bedienkontext, lesbare Vorschau und Textfeldwarnung | A | Native Zell-, Objekt- und Foliennavigation, Vorwarnung, saubere Präsentation und unabhängige Umbruchprüfung |
| Menüs innerhalb des Fensters und beschriftete Icon-Schaltflächen | B | Formen-, Haupt- und Kontextmenü in veränderter Fensterbreite geprüft. Native Tooltips und Touchziele sind implementiert. Die physische Erprobung mit Smartboard und abweichender Monitoranordnung steht aus. |
| Bildzuschnitt und Erhalt älterer Präsentationen | A | Doppelklick, Zoom, Verschieben, vollständiges Einpassen sowie PDF-Rundlauf am Mac |
| Vier lokale Diagrammtypen und Dateneingabe | A | Native Säule, Balken, Linie und XY, Zahlen mit Punkt und Komma, Lücken, Null, Bereichszuordnung und Einfügen eines Zellblocks |
| Dauerhafte Zuordnung zu Quellen und Bereichen | A | Stabile Kennungen, strukturelle Änderungen und Teilbereich, Kopie, Vorlagentransfer, Löschen, Undo und Wiederöffnen |
| Unterrichtsablauf, Editor und Export | A | Fensteraufzeichnung, zwei Klicks bzw. emulierte Tipps ab aktivierter Tabelle, Unterrichtskopie, Vektor-PDF und offline eingebetteter SCORM-Pilot |
| Geräte- und Schuleinsatz | B | Native Apple-Silicon-Fassung und Chromium-Touch geprüft. Physisches iPad, Smartboard, Fernbedienung und Schul-LMS gesondert erproben. |

Die Matrix führt Auftrag 01, die Korrektur der Betriebsmodi, Timer-Nachtrag, grüne Oberfläche, Editorlayout, HTML-Nachtrag, Veröffentlichung, Browserpaket und die 19 Abschnitte von Auftrag 02 sowie Runde 02b und die Abschnitte A bis D von Runde 03 sowie Runde 04, Runde 05 und die Entwicklungsrunden 06 bis 09 zusammen. Historische Rundenabschnitte dokumentieren den damaligen Stand. Die jüngste Konzeptentscheidung gilt. Die Belege, Testbedingungen und Gerätegrenzen stehen im [Prüfbericht](Pruefbericht.md).

**Statusschlüssel.** A = vollständig umgesetzt und geprüft. B = umgesetzt, aber noch nicht vollständig geprüft. C = teilweise umgesetzt. D = nicht umgesetzt. E = bewusst für eine spätere Phase vorgesehen. A bezieht sich jeweils auf den konkret beschriebenen Prüfgegenstand.

| Bereich und Anforderung | Status | Ist-Stand und Nachweis |
| --- | --- | --- |
| Lokal nutzbares, fachneutrales Studio, freie Materialien, ohne Pflichtkonto, Abonnement oder eigene Cloud | A | Produktivbuild startet offline, Bibliothek und Gestaltungsfreiheit sind lokal verfügbar. |
| Bewusste Reduktion, verständliche Erstnutzung für Lehrkräfte | B | Kontextwerkzeuge, kurze Wege und Unterrichtsabläufe praktisch geprüft. Beobachtung neuer Lehrkräfte steht aus. |
| Electron, React, TypeScript, trennbare Modell-, Medien-, Import-, Widget- und Speicherkomponenten | A | Zwei Speicherdienste und gemeinsame Ansichten im produktiven Build. Architektur und Dateigrenzen dokumentiert. |
| Eigenständige Apple-Silicon-App, spätere Weitergabe, Windows-Option | B | ARM64-Bundle gebaut, ad hoc signiert und statisch geprüft. Start auf dem lokalen M1 bestätigt. Weitergabe auf anderen Macs offen. Windows bleibt eine spätere Option. |
| Genau Editor und eine Live-Präsentation, störungsfreier Standard, Plus/T, sofortige spontane Änderungen | A | Modusübergänge, ein-/ausblendbare Werkzeuge, vorhandene Elemente, neue Folien und Timer im laufenden Vortrag bedient. |
| Live-Übernehmen, Verwerfen, getrennte Unterrichtsfassung, lokale Sitzung | A | Neue ID bei Kopie, Original nach Verwerfen unverändert, Revisionserhalt bei konkurrierender Änderung. Reale Wiederaufnahme und Modelltests. |
| Referentenansicht im zweiten Fenster mit Notizen, Folien und verbundener Navigation | B | Eigenes Electron-Fenster geprüft. Physischer Beamer und Zwei-Monitor-Verhalten offen. |
| Gedämpftes Grün, klar erkennbarer aktiver Zustand, helle und dunkle Oberfläche, unabhängige Präsentationsfarben | A | Laufzeitaufnahmen in beiden Darstellungen und PDF-Farbprüfung. |
| Kompakte Kopfzeile, umbenennbarer Präsentationsname, entfallener Titelbereich, große unverzerrte Folie | A | Vier Fenstergrößen vermessen. Weder Folienformat noch Foliennummer werden rechts redundant angezeigt. |
| Miniaturstreifen unten, Auswahlrahmen und Nummern, ohne Folientitel, Drag-and-drop, automatisches Nachführen, Plus, Duplizieren, Löschen, einklappen | A | Filmstreifen 76 px, Alternativzugänge im Kontextmenü, nachgeführte Auswahl in Editor- und Layouttest. |
| Schmale rechte Leiste, integriertes Einfügen, kontextabhängige Gestaltung, vertikal scrollbar und einklappbar | A | 218 px bei regulärem Fenster, stabile Fläche beim Auswählen und vollständiges Einklappen im Layouttest. |
| Ohne Auswahl Hintergrund, Einfügen und einklappbare Präsentationsvorgaben. Grafischer Farbwähler, Palette und Hintergrundbild, ohne Hex-Eingaben und technische Pflichteinstellungen | A | Farbpalette, Bild und Vorschau im Layouttest. 16:9 bei Neuanlage, importierte 4:3-Projekte proportional. |
| Ausrichtungshilfen als Voreinstellung, kompakte Bedienflächen, Maus, Tastatur, Smartboard | B | Einrasten, Positionseingabe, Tastatur, simulierte Touch-Gesten. Physische Treffgenauigkeit und Schreibkomfort offen. |
| Individuelle vier Ebenenbefehle zentral für lokale/globale Elemente, Kontext und Eigenschaften, kein separater Ebenenbereich | A | Gruppenreihenfolge, Ebenenwechsel, Erhalt nach Öffnen, Live und gerasterte PDF-Pixel geprüft. Spätere Elementtypen übernehmen das Modell. |
| Formen, Text, Bilder, PDF und Countdown frei verschieben und skalieren, drehen, Deckkraft, sperren, verstecken und zurückholen | B | Praktische Überlagerung, Zugriff auf verdeckte Objekte, Entsperren, sichtbar machen, Größe und Position geprüft. Vollständiges Gesten-/Rotationstableau am Smartboard offen. |
| Mehrfachauswahl, Gruppieren/Lösen, Kopieren/Einfügen, Duplizieren, Löschen, Ausrichten und Verteilen, Undo/Redo | B | UI- und Modelltests für Auswahl, Gruppen, Stapel, Zwischenablage und Historie. Kein vollständiger Gerätetest aller Verteilungsvarianten. |
| Direkter Text, Absätze, Listen, gemischte Hervorhebungen, Größe, Gewicht, Kursiv, Unterstreichung, Farben, Hintergrund, Zeilenabstand und Ausrichtung | B | Reale Abschnittsformatierung nach Neustart geprüft. Unterschiede komplexer Mischformatierung und einzelner Schnitte auf macOS offen. |
| Sechs Grundformen, Kontur und Füllung. PNG/JPEG/WebP/SVG per Datei oder Drop, Einpassen, Strecken und Ausschnitt | B | Formen im Ebenentest, eingebettetes Bild im Upgrade, SVG-Ausschnitt im GUI-Test. Aktive/externe SVG-Bestandteile werden bereinigt. Komplexe Grafikvarianten bleiben Prüffälle. |
| Dateibasierte Bibliothek, frei wählbare Orts- und Unterordner, bestehende Ordner öffnen, offline arbeiten, zwischen Sammlungen wechseln | A | Speicheradapter und echter GUI-Transfer in zweite lokale Bibliothek, Medien und Metadaten eingebettet. |
| Freie logische Ordner, neue/umbenannte/duplizierte/verschobene Projekte, sichere Löschung, Suche, Favoriten, zuletzt geöffnet, Vorschauen | B | Relevante Bestandsfunktionen erhalten. Bibliotheks- und Modelltests mit Ordnern, Suche, Favoriten, Auswahl. Nicht alle Kombinationen über zwei Provider getestet. |
| Projektdateien unabhängig vom Profil, stabile IDs, Revision, migrationsfähiges Ressourcenformat, Archiveignung | A | Version 1 eingelesen, Version 2 exportiert. Eigenständige Datei mit Inhaltskennung, Versionierungsbelegen und eingebetteten Medien. Entscheidung und Kosten dokumentiert. |
| Große Bibliotheken und binäre Ressourcen | B | Bedarfsgesteuerter nativer Katalog mit Voransicht und Revisionsprüfung. Vergleich mit 248 Projekten in Runde 03. HTML-Ressourcen liegen binär vor. Klassische Bild- und PDF-Medien verbleiben im Projekt. |
| Alte IndexedDB und Einzelprojekte erkennen, vor Migration vollständig sichern, alle gesunden Projekte/Ordner/Medien übernehmen, prüfen und wieder anlaufen | A | Echtes Versionsupgrade, beschädigtes Projekt, vollständiger Rohvergleich. Migration kleiner und größerer Testbestände, unvollständiges Staging und erneutes Öffnen. |
| Externe Änderungen, neue und verschobene Dateien, Schutz vor stillem Überschreiben, zwei konkurrierende Fassungen | A | Zwei lokale Dateireplikate getrennt geändert und zusammengeführt. Mehrere Heads angezeigt und getrennt lesbar. Geprüfte Nachfolger, typ- und zweiggebundene Belege, lokale Ersatzfassung und expliziter Löschkonflikt. Alle sechs unabhängigen Regressionen am aktuellen Code bestanden. |
| iCloud Drive und andere Finder-Synchronisierer, Verfügbarkeit und verständliche Ausnahmehinweise | B | Normale Dateisystemoperationen, Dateiscan, Platzhaltererkennung und lokale Statusanzeige. Providerverhalten, Offline-Pins und zwei physische Macs offen. |
| Lokaler Sitzungs- und Timerzustand, keine ungewollte Synchronisierung der Unterrichtskopie | A | Sitzungsdatei außerhalb des Bibliotheksordners, getrennte Instanzen und eigenständiger Kopierabschluss geprüft. Kamerastreams und flüchtige Standbilder bleiben in der aktiven Ansicht. |
| Absturzsichere Veröffentlichung, Autosave, Schreibfehler, Platzmangel und Wiederanlauf | B | Temporärdateien, fsync, atomarer Rename, sichtbarer Wiederholungsweg. I/O-Fehler, ENOSPC und unvollständiges Fragment simuliert. Stromausfall und erschöpftes APFS-Volume offen. |
| Mehrere vom Projektordner unabhängige Stände, Aufbewahrung, Wiederherstellung einzelner Projekte und Gesamtsicherung | A | Zwölf lokale Projektstände. Gestufte Sicherung in frischem Profil geöffnet und mit dem produktiven Leser geprüft. Separate Bergung beschädigter Originale und Abbruch bei Quellenänderung getestet. |
| Versionsschema für Geometrie, endliche Zahlen, Deckkraft, Timer, Typen, IDs, Quellen, Gruppen und Ebenen | A | Negative Importe über die Oberfläche. Gemeinsame Prüfung migrierter, geladener und wiederhergestellter Dokumente. Grenzwerte im Speicher- und Validierungscode. |
| Fehlerhafte Metadaten, zyklische Ordner, unsichere HTML/SVG-Inhalte, gesunde Projekte zugänglich halten | A | Bereinigte Ausgabe nach Neustart kontrolliert. Ordner repariert und Einzelprojekt isoliert. Originalbestand vor Migration gesichert. |
| Acht frei lizenzierte, mitgelieferte Familien, Offline-Lizenzen, nachvollziehbare Behandlung alter Systemschriften | A | Schriftressourcen und Lizenzen im Build, acht Familien und Zeichenauswahl geladen. Bestehende Familiennamen bleiben sichtbar. |
| Identisches Schriftbild auf Zielgeräten, alle Zeichen und Schriftschnitte, Miniaturen und PDF | B | Gemeinsamer Renderer, vollständiger lokaler Build und PDF-Textextraktion. Gerätevergleich und Glyphen außerhalb der gelieferten Teilmengen offen. |
| PDF-Import als Folie und Element, Seitenauswahl, Medien und Ebenen, Bibliotheks- und Einzelfolienexport | A | Mehrseitige Quellen, unterschiedliche Ausrichtungen und Größen, Folio-Text, Formen, Timer und direkte Auswahl im GUI-Test. |
| PDF-Originale, verlustarmes Skalieren, Zuschnitt, Transformationen, Schärfe und durchsuchbarer Re-Export | B | Echter Canva-Export und eigener Test mit gedrehter Seite, Grafik- und Textvergleich. Transparenz/Annotationen und Browserpfad mit dokumentiertem Vorschaudruck. Vollständige Sonderfallabnahme offen. |
| Quadrat-/Breitlayout eines Timers, Ring, Zeit, Minuten-/Sekundentasten, Gedrückthalten, Größenänderung während des Laufens | A | Tatsächliche Widgetmaße, Touch-Ziele, Haltewiederholung, Deadline und veränderliche Ringdauer geprüft. Kleine Widgets besitzen eine vergrößerte Bedienfläche. |
| Start, Pause, weiter, Reset, Nullpunkt, Verlängerung, mehrere globale Timer, Werkzeuge aus, inaktives Fenster, Signal | B | Zwei Timer auf neuer Folie und in inaktivem Tab, Neustart nach Null und unabhängige Steuerung geprüft. Echter macOS-Ruhezustand und akustische Abnahme offen. |
| Größenabhängige Darstellung zukünftiger Widgets bei erkennbarem Bediennutzen | E | Gemeinsamer Größenbeobachter und Kriterien dokumentiert. Entscheidung erfolgt je Widget. |
| MacBook Air M1 13 Zoll, Touchbetrieb, Reaktionszeit unter realen Unterrichtsbedingungen | B | Vier simulierte Fenstergrößen und echte Chromium-Zeigertests. Test am Zielgerät und Smartboard ausstehend. |
| iPad-Editor, zusätzliche native iPad-App, iPad-Bibliothekssynchronisierung und volle Editor-PWA | D | Gemäß jüngster iPad-Entscheidung ausdrücklich außerhalb des Entwicklungsumfangs. |
| Interaktiver SCORM-1.2-Export und genau ein SCO | C | Eigenständiger Sechs-Folien-Pilot mit bestehender Live-Oberfläche, Kontrastaufgabe und lokal geprüftem LMS-Lebenszyklus. Export beliebiger Projekte aus der Bibliothek folgt nach itslearning-Abnahme. |
| Persönliche Anwendungsbibliothek und Revisionen | B | HTML-Datei, Ordner und ZIP mit freier Wahl des HTML-Einstiegs. Namen, Kategorien, Favoriten, Bild, Update und Entfernen. Unveränderliche Revisionen, Binärspeicher, Projektpaket und Gesamtsicherung. Optionale externe URLs bleiben geplant. |
| Anwendungen in der einheitlichen Live-Präsentation | B | Über Plus einfügen, skalieren, proportional anpassen, verschieben, fixieren, anordnen, verstecken, maximieren, wiederherstellen, neu starten, schließen. Treffziele bei Überlagerung mit Text und Form in Chromium geprüft. Smartboard offen. |
| Lokale, folienübergreifende und temporäre Anwendungen, Rechte und PDF | B | Sitzung, Folienwechsel und interaktives Three.js-Original praktisch geprüft. Synthetisches Mikrofon getrennt freigegeben. PDF mit statischem Ersatz geprüft. Savannenruhe, physische Geräte und externe Sicherheitsabnahme offen. |
| Dokumentenkamera über eigenes iPhone, weitere iPhones und Schul-iPads; Live, Standbild, Trennen, optional übernehmen | C | Integrierte lokale Dokumentenkamera mit simulierter Videoquelle geprüft. Separater lokaler Kopplungsprototyp. Integrationskamera und reale Schulgeräte stehen aus. |
| Lokale sichere Kopplung ohne Pflicht-App, Wechsel, Zoom, Drehung, Ausschnitt, Markierungen, Fernbedienung | E | Lokaler Vertrauensaufbau, WebRTC und Empfängerzustand im Mobilgeräteplan. |
| Digitale Tafel, Zeichnen auf Medien/PDF, Stift, Marker, Radierer, Laser, Abdeckungen, Aufdecklösungen und Einblendungen | B | Gemeinsames Ebenenmodell im Editor und in der Live-Präsentation umgesetzt. Belege und offene Geräteabnahme siehe Runde 05. |
| Tabellen und verbundene Darstellungen | B | Bearbeitbare Tabelle, Linie und Pfeil mit stabilen Ankern. Native Unterrichtsfassung, Übertragung und PDF geprüft. |
| Diagramme, Koordinaten, Zeitstrahlen und Formeln | E | Bedarf im Unterricht vor einer Spezialisierung prüfen. |
| Karten, Zuordnung, Lückentext, Bildvergleich, weitere variable Unterrichtsstrukturen | E | Didaktische Erweiterungen nach Stabilisierung des Fundaments. |
| Uhr/Stoppuhr, Arbeitsampel, Sozialform, Namensauswahl, Gruppen, QR, Lautstärke und Arbeitsphasen | E | Künftige Unterrichtswerkzeuge; diese Runde stabilisiert den Countdown. |
| Lokale Audio- und Videodateien | B | Nativer gestreamter Import und Wiedergabe auf dem M1. Der praktische Geräte- und Codecvergleich auf iPad steht aus. |
| GIF, zusätzliche Webinhalte, PowerPoint, Schüler-/Lösungsfassungen und Handouts | E | Weitere Importadapter und Ausgaben sind im Entwicklungsplan erfasst. |
| Echte praktische Bedienung, reproduzierbare Screenshots, kurze Aufzeichnungen, PDFs, Beispiele, automatisierte Tests, Quellcode, Dokumentation und Startanleitung | A | Sichtprüfungspaket, Prüfskripte, Beispielbibliothek, Unterrichtsaufzeichnungen und Entwicklungsarchiv. |
| Commitbezogene Lieferpakete und Veröffentlichung | B | Entwicklung, Sichtprüfung, Offlinebrowser und SCORM-Pilot. Vollständige Kennungen, GitHub-Abgleich und Paketnachweise in der Übergabe. Geräteabnahmen sind offen. |
| Ablage auf dem persönlichen Mac-Desktop | D | Die Cloud-Maschine hat keinen Zugriff auf den persönlichen Mac. Cloud-Desktop und herunterladbare Kopien dienen der Übergabe. |
| Fehlende bekannte Projekte, beschädigter Nachfolger, kalter Start, ausdrückliche Löschung und vollständige Sicherung | A | Alle 17 bisherigen und neun zusätzlichen unabhängigen Dateisystemtests. Zusätzliche Tests für Wiederstart, Lieferreihenfolge und ausbleibende Wiederveröffentlichung. |
| Kanonische Dokument-, Zweig- und Revisionsreferenzen | B | Repliken, Sitzung, letzter Zugriff, Favorit und Ordner wurden auf getrennten Dateibäumen geprüft. Erprobung auf zwei realen Macs mit Synchronisationsdienst steht aus. |
| Zwischenablage, Projektkopien, Mehrfachauswahl, Gestaltungsvorgaben und Formatübertragung | C | Bildzwischenablage, Objekt- und Folienkopien sowie Formatübertragung sind nutzbar. Präsentationsweite Gestaltungsvorgaben stehen aus. |
| Bildschirm ausblenden, Fernbedienung, interne Folienlinks, Ressourcenprüfung und Einblendreihenfolge | C | Verdunklung, Ressourcenprüfung, Einblendungen und kompatible Navigationstasten sind verfügbar. Interne Links im nativen Live-Modus und SCORM-Pilot geprüft. Physische Fernbedienung offen. |


## Runde 04 · Stabilisierung und Vorbereitung

| Auftrag | Stand | Umsetzung und Abnahme |
| --- | --- | --- |
| NEW-APP-01 und -02 | B | Private Importvorbereitung, Abbruch bis zur Kartenbestätigung und geprüfte Reparatur nach SHA-256. Eigene Regressionen am alten und neuen Stand, ZIP und portables Projekt mit produktiven Abhängigkeiten geprüft. Die 16 nachgelieferten Originalfälle bestehen in Runde 05. |
| NEW-APP-03 und -04 | B | Unterrichtsbereitschaft für Bild, PDF und referenzierte App-Dateien. Warnung bei fehlenden Daten vor dem Live-Start. Defekte Karte wird mit ihrem Dateinamen ausgewiesen, intakte Karten bleiben nutzbar. Originalabgleich in Runde 05 abgeschlossen. |
| Ebenen, Größe, Zustand | A | Interaktive Überlagerung, Maximierung, exakte Wiederherstellung, responsive und fest skalierte Darstellung sowie Fortbestand eines laufenden Three.js-Modells unter Linux-Electron geprüft. |
| Kamera, Mikrofon und Beenden | B | Der Test prüft Widerruf, neue Zustimmung, Signal und das Entfernen der Instanz. Physische Geräte und Savannenruhe stehen aus. |
| Parallele Karten und verzögerte Daten | B | Gleichzeitige Bearbeitung in zwei lokalen Replikaten, Zusammenführung und erneutes Lesen. Zwei reale Macs und iCloud stehen aus. |
| Sicherung und Transport | A | Vollständiger Sicherungs- und Wiederherstellungslauf mit alter und neuer Anwendungsrevision, ZIP-Import sowie tatsächlicher Projekt-Rundlauf in Electron. |
| Bildzwischenablage | B | PNG aus der Betriebssystem-Zwischenablage unter Linux als bearbeitbares Bild eingefügt. Textbearbeitung und Objektkopie verwenden weiterhin ihre passenden Zwischenablageformate. Mac-Geräteabnahme steht aus. |
| Folienkopie und Mehrfachauswahl | A | Einzel-, Umschalt- und Cmd/Strg-Auswahl, gemeinsame Aktionen, PDF-/Projektauswahl und Übernahme in eine andere Präsentation derselben Bibliothek. Tests prüfen Kollisionen, Bild- und PDF-Ressourcen, Gruppen, Ebenen und globale Instanzen. |
| Format übertragen | A | Aufnahme und Anwendung im Objektkontextmenü. Die Positivliste pro Typ schützt Inhalt, Geometrie, Medienbezüge und Widgetzustand. |
| SCORM und Apple Silicon | B | Gemeinsame Webkomponenten und nativer Adapter bleiben Grundlage. Schul-iPad mit itslearning und native macOS-Abnahme stehen aus. |

## Runde 05 und Nachtrag zur Editorbedienung

| Anforderung | Stand | Umsetzung und Abnahme |
| --- | --- | --- |
| CA-01, Manifestreparatur | A | Erneuter Import des nachweislich identischen Builds repariert die Revision. Referenzen und weitere Revisionen bleiben gültig. |
| CA-02, fehlerhafte Karten | A | Strikte Gesamtsicherung und getrennte Bergung. Verfügbare Originalbytes, unlesbare oder fehlende Pfade und geborgene Ressourcen sind nachvollziehbar. |
| CA-03, Kennungen bei Transfers | A | Gemeinsamer Namensraum für Dokumente, Folien, Medien, Objekte und Gruppen. Eigenständige Objektkopien und Folienexporte verwenden dieselbe Reservierung. |
| Stift, Marker, Radierer und Laser | B | Echte Linux-Electron-Interaktion auf PDF und Bild, Marker-Überzeichnung, gezieltes Radieren, Undo/Redo und flüchtiger Laser. Handschrift auf einem physischen Smartboard steht aus. |
| Tafelstriche, Ebenen und Unterrichtsfassung | B | Normale Objekte mit Vektorgeometrie. Verschieben, Skalieren, Gruppieren, Kopieren, Ebenenwechsel, Speichern und PDF. Laufender Three.js-Frame und Tafel wurden übereinander bedient. |
| Abdeckungen, Einblenden und Verdunklung | B | Bewegliche Form, gemeinsam oder einzeln freigegebene Elemente, Vor- und Rücksprung, B/Punkt und Rückkehr per Tipp. Timer läuft weiter. Praktische Fernbedienungs- und Beamerabnahme offen. |
| Dateidrop in Editor und Live | B | Mehrfachablage von Bild und gewählter PDF-Seite, Abbruch und Undo/Redo, HTML, Ordner und ZIP. Relative Ressource nach Entfernen des Quellordners geladen. Echter Chromium-Dateidrop unter Linux, Finder-Abnahme offen. |
| Objektkopie und gemischte Gruppen | B | Auswahlrahmen, Zusatzauswahl, Tastenkürzel, Kontextmenü, proportionale Skalierung, gemeinsames Fixieren, Ebene und Duplikat. Projektwechsel 4:3 zu 16:9, erneutes Öffnen, PDF und unabhängige Anwendungsinstanz geprüft. |
| Magnetisches Einrasten | A | Folienmitte, Ränder, Kanten und Mittelpunkte sichtbarer Objekte, gleiche Abstände benachbarter Objekte. Toleranz in sichtbaren Pixeln, Gruppenrahmen und Alt-Freistellung im Laufzeittest. |
| Last und Plattformgrenzen | B | 320 schnelle Striche im Browser, zusammengefasste Schreibvorgänge und erneutes Öffnen. Auslieferungs-ASAR und Browserpaket offline unter Linux geprüft. Schul-iPad, Apple Silicon und Smartboard bleiben eigene Abnahmen. |
| Bestandsschutz und nächste Importtypen | E | Audio und Video per Dateiablage, Schüler-/Lösungsfassungen, allgemeiner SCORM-Export, Unterrichtswidgets, Tabellen, Verbindungen, Gestaltungsvorgaben, Vorlagen und PowerPoint-Import bleiben im Entwicklungsplan. |

## Runde 06

| Anforderung | Stand | Umsetzung und Nachweis |
| --- | --- | --- |
| Acht gemeinsame Griffe, Anker und Inhalte | A | Alle Eck- und Seitengriffe im Electron-Fenster gezogen. Drehung, proportionaler Inhalt, einachsiger Umbruch, Vorschau, gespeicherter Endzustand und Undo/Redo geprüft. |
| Gruppen, Auswahl und Hilfslinien | B | Gemeinsamer Rahmen für gemischte Gruppen, verborgene Mitglieder in der Geometrie, Schutz bei Fixierung, sichtbare Einrastschwelle und Alt-Freistellung. Physischer Smartboard-Test offen. |
| Countdown und HTML-Anwendungen | A | Laufender Timer in Editor und Live breit- und zusammengeschoben. WebGL-Modell an allen acht Griffen gezogen und die Identität seines laufenden Frames geprüft. |
| Dateiablage und Kopie | B | Gemeinsame Importtransaktion, Sitzungskennung, erreichbare Position am Folienrand, neue Objektkennungen und Ressourcenübernahme. Finder-Abnahme am Mac offen. |
| Radierer 097-01 und Marker-PDF | A | Vier unabhängige Fälle, zusätzliche Tests für elliptische Trefferflächen. Nativer Export eines reinen Text-/Markerprojekts mit Pixelvergleich. |
| Integrierte Dokumentenkamera | B | Start nach Zustimmung, Auswahl, Standbild, Zuschnitt und Übernahme als Bild. Electron-Lauf mit simuliertem Videoeingang einschließlich Trennung, Wiederanlauf, leerer Medientabelle, statischem PDF und Trackfreigabe. Physische Kameras und Apple-TCC offen. |
| Mobile QR-Kopplung | C | Getrennter HTTPS-Prototyp für einmalige Einladung, gemeinsame Bestätigung und direkten WebRTC-Transport. Abnahme mit Safari, Schul-WLAN und MDM offen. |
| Hauptprodukt, SCORM und Lieferung | B | Apple-Silicon-Paket, Offline-Browser, SCORM-1.2-Pilot und Sichtprüfung. Reale Apple-Silicon- und itslearning-Abnahmen ausstehend. |

## Runde 07

| Anforderung | Status | Nachweis oder Grenze |
| --- | --- | --- |
| F8-02 und F8-03 | A | Originaltests aus dem Prüfarchiv, stabile Gruppenskalierung beidseits von 45°, gemeinsame Geometriegrenzen und PDF-Regression. |
| Lokaler Kamerabetrieb | B | Echte eingebaute FaceTime-HD-Kamera mit Gerätauswahl, Bildfluss und Trackende. Einfrieren, Trennung, Kopie und flüchtige Daten zusätzlich mit synthetischem Eingang geprüft. Physischer Wechsel zu USB oder Integrationskamera offen. |
| Eigene Unterrichtsmedien | B | Dateidialog und nativer Dateidrop, Containerprüfung, Decoderprobe, Wiedergabesteuerung, unverzerrtes Video, Ebenen, gemeinsame Griffe und Beenden beim Ausblenden. Chromium-Eingabe automatisiert. |
| Große Ressourcen | B | 96 MiB PCM zweimal eingefügt, nur ein Blob. Start, Speicher, Autosave, Projekttransfer, Sicherung, Wiederherstellung und schadhafte Ressource geprüft. Reale iCloud-Platzhalter und mehrstündige Videos offen. |
| Tabellen | B | Zellbearbeitung in beiden Modi, Gewichte, Ausrichtung, Zellfarbe, Font, Rahmen, TSV, gemeinsame Transformation, Kopie, Unterrichtsfassung, Neustart und durchsuchbarer PDF-Text. |
| Intelligente Linien und Pfeile | B | Freie und gebundene Enden, zwei Routen, wählbare Pfeilspitzen, gemeinsame Objektbearbeitung. Zielbewegung samt Vorschau, Löschen, interne Referenzen, Folientransfer und Undo/Redo geprüft. |
| SCORM und iPad | B | Paket mit lokalen Medien, Tabelle und gebundenem Pfeil. Geräteabnahme auf verwaltetem Schul-iPad und im tatsächlichen itslearning offen. |
| Verteilung und Geräte | B | arm64-Entwicklungsbuild auf dem M1, ad hoc signiert. Keine Notarisierung. Externer Beamer, USB-Geräte und physisches Trackpad im Unterricht offen. |

## Runde 08

| Anforderung | Status | Nachweis oder Grenze |
| --- | --- | --- |
| Direkte Tabellenbedienung | A | Ab ausgewählter Tabelle ein Zug für eine Trennlinie, ein Klick zum Einfügen und zwei zum Löschen. Bereichsformatierung, alle acht äußeren Griffe, Drehung, Direkttext, Tastaturnavigation, Undo und Live-Bearbeitung nativ geprüft. |
| Stabile Aktualisierung | A | Signaturgeprüfte arm64-App am festen Pfad, Finder-Alias und getrennter Profilwechseltest. |
| Mehrzeilige Tabellenübernahme | B | Reproduzierbare HTML- und TSV-Daten über die macOS-Zwischenablage. Zelltext, Sonderzeichen, Leerfelder, Zielstil und Undo/Redo geprüft. Kein installiertes Excel. |
| Präsentationsvorgaben | A | Projektbezogene Schrift, Farben, Palette, Hintergrund und Formkontur. Neuanlage und ausdrückliche Übertragung samt Undo geprüft. |
| Persönliche Folienvorlagen | A | Kontextmenü, Kategorien, Umbenennen, Aktualisieren und Löschen. Bearbeitbare Kopie mit unabhängigem Inhalt nach Neustart. HTML, 96-MiB-Audio und gebundene Formen gemeinsam in 4:3 übertragen. |
| Interne Folienlinks | A | Objektbezogene stabile Ziele, sichere Behandlung gelöschter und nicht mitkopierter Ziele. Eigener Live-Auslöser im nativen Programm und im SCORM-Pilot. |
| App-Icon | B | Gemeinsame Vektordatei, zehn native Iconvarianten, Bundle und Browser-Favicon. macOS liefert das Leinwandmotiv für Datei und laufendes Programm. Manuelle Sichtabnahme von Dock und Programmwechsler offen. |
| Geräte- und Unterrichtsabnahme | B | Lokale automatisierte Bedienung auf dem M1. Physischer Finder-Drop, erneute reale Kameraabnahme und schulisches itslearning bleiben gesondert. |

## Runde 08.1

| Anforderung | Stand | Nachweis oder Grenze |
| --- | --- | --- |
| Tabellenmaße und Struktur | A | Grenzwerte für 1–64 Zeilen und Spalten, beide Achsen, Rahmenbreite, acht Griffe, Zwischenablage und Vorlagen. Nutzbare Zellflächen im nativen Fenster gemessen. |
| Zellfokus und Live-Abschluss | A | Einfügen, Löschen, Undo/Redo, Weiterarbeiten per Tastatur und Abschluss durch Außenklick. |
| Globale Elemente in Einzelvorlagen | A | Bereits vorhandene Zielfolien unverändert. Gruppen, Referenzen, Reihenfolge und der gewöhnliche Folientransfer separat geprüft. |
| Beschriftete Formen und Linien | B | Direkte Eingabe, sechs Geometrien und durchsuchbarer PDF-Text. Physische Touch-Erprobung im Unterricht offen. |
| Drehgriff, kompakte Eigenschaften und Aufdecken | B | Gemeinsames Datenmodell für Editor, Live und Pilot. Anzeigefläche und konkrete Bedienwege im Prüfbericht. Schul-iPad und Smartboard offen. |

## Gezielte Nachkorrektur 0.8.2

| Gegenstand | Stand | Prüfung |
| --- | --- | --- |
| Live-Tasten und Formtext | A | Direkteingabe im Editor, Doppelklick in Live, Schwarzbild, Werkzeuge, Folienwechsel und Rückkehr nach Zell- oder Formauswahl im nativen Fenster. |
| Zelltext und Folienrand | A | Native Messung mit zwei Schriftgrößen. Editor, Bereitschaft und Exportdialog benennen die betroffenen Inhalte. Ausdruck und saubere Präsentation blenden die Hinweise aus. |
| Ausrichtung und Miniaturen | A | Drei vertikale Positionen an derselben Form, Undo/Redo, drei Textzeilen im WebP und horizontaler Schriftzug am gedrehten Pfeil. |
| Unterrichtsgeräte | B | Die Mac-Prüfung löst Tastencodes und Touch-Ereignisse aus. Physischer Presenter, Smartboard und schulisches LMS bleiben für die Unterrichtserprobung offen. |
