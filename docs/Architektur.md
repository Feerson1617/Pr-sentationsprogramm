# Architektur

## Bildimport und Kameraauswahl ab 0.9.6.1

Alle Dateiwege reichen HEIC und HEIF an denselben Bildimport weiter. Ein in der Mac-App mitgeliefertes Programm dekodiert das Primärbild mit ImageIO. Core Graphics richtet gedrehte oder gespiegelte Pixel ohne Größenänderung aus. Der PNG-Ausgabepfad übernimmt den Farbraum und transportiert keine EXIF- oder Standortdaten. Kopierte HEIC-Bilddaten und Finder-Dateireferenzen liest Folio beim Einfügen aus der macOS-Zwischenablage. Projektmodell, PDF- und SCORM-Wiedergabe verwenden den bestehenden PNG-Pfad.

Die Kamera öffnet den gewählten Videoeingang mit dem vom Treiber angebotenen Startprofil. Folio liest die Videoeingänge während der Freigabe und hält eine benannte Liste bei anonymen Browserantworten vor. Nach Start des laufenden Bilds fragt Folio höhere Qualität am bestehenden Track an. Eine abgelehnte Einstellung lässt den laufenden Videostream bestehen.

## Bearbeitung und flüchtige Zustände ab 0.9.6

Das gespeicherte Kennzeichen `cover` bleibt gültig. Die Live-Ansicht ersetzt verdeckte Objekte vor dem Zeichnen durch eine Augenschaltfläche. Die Liste der aufgedeckten IDs und ihre Undo-Schritte gehören zur Sitzung. Der normale PDF-Pfad übergibt keinen Live-Zustand. Einblendschritt und dauerhafte Ausblendung werden vor der Augenschaltfläche ausgewertet.

Die gemeinsame HTML-Bearbeitung erzeugt UL/LI und misst den formabhängigen Innenbereich im Browser mit den tatsächlichen Schriftformaten. Der Transformationspfad verwendet dieselbe Prüfung für Vorschau und Endzustand. Normierte Quellkoordinaten in `cropRect` beschreiben den optionalen Bildausschnitt. Frühere Bildparameter bleiben lesbar. Die Abstandsausrichtung verwendet die projizierte gemeinsame Außenbegrenzung und sichtbare Nachbarn.

Die persönliche Sammlung liegt in der gewählten Materialbibliothek. Ein kleines Verzeichnis enthält Farbreihenfolge, Bildnamen, Miniaturen und Nutzungsreihenfolge. Originale liegen getrennt unter ihrer Inhaltsprüfsumme. Beim Einfügen erhält das Projekt seine eigene Ressource. Sicherung und Wiederherstellung prüfen die Referenzen sowie die Prüfsumme des Verzeichnisses. Die Bibliothek wird beim bloßen Lesen der neuen Sammlung nicht umgeschrieben.

Die Dokumentenkamera hält pro laufender Quelle höchstens zwei wechselnde Quellbilder im Arbeitsspeicher. Sie vergleicht alle 180 ms Details und Veränderung auf einer 320 × 180 Pixel großen Messkopie. Das Bild für die Anzeige bleibt in der verfügbaren Videoauflösung. Manche iPhones liefern beim Anhalten ohne Stummsignal weiter dasselbe unscharfe Bild. Ein starker Detailabfall mit wiederholtem Ersatzbild schützt den letzten brauchbaren Stand, auch wenn das Signal noch läuft. Ein neues detailreiches oder fortlaufend wechselndes Motiv gibt die Vorschau wieder frei. Diese Erkennung ist eine Heuristik. Für sehr gleichförmige Motive und Pausen vor dem ersten scharfen Bild gibt es keine Qualitätsgarantie. Das Einfrieren in Folio trennt das gewählte Bild vor einem optionalen höher aufgelösten Sensorfoto vom Puffer und beendet den Track. Eine kameraobjektbezogene Ansicht behält ein Standbild während der Sitzung. Nur die ausdrückliche Bildübernahme erzeugt eine Dokumentressource. Der Zuschnitt ist von der Quellauflösung getrennt.


## Noch ausstehende Koordinaten ab 0.9.5

Die vorhandene Spaltenbewertung in `src/chart.ts` berücksichtigt eine erkannte Koordinatenüberschrift auch dann, wenn alle zugehörigen Zellen leer sind oder Fehlwertmarkierungen enthalten. Eine vorbereitete numerische Achse behält bei der Bestätigung ihre numerische Skala. Fehlen Koordinaten für alle Zeilen oder lassen mehrere Messgrößen verschiedene Deutungen zu, bleibt die Zuordnung überprüfbar. Die gespeicherten Tabellenbindungen und das Dateiformat sind unverändert.

## Spaltenrollen ab 0.9.4

`suggest` in `src/chart.ts` prüft die erste Zeile über mehrere Spalten hinweg auf Überschriften. Für jede Spalte ermittelt die Funktion, ob eine Kennung, eine Einheit, eine Messüberschrift oder ein Hinweis auf Notizen vorliegt. Dazu kommen die Zahleneinträge, Kategorien und Fehlwerte im ausgewählten Bereich. So lässt sich beispielsweise die Kennung „Probe“ von der vorbereiteten Messreihe „Probe A (g)“ unterscheiden. Eine benannte Messreihe kann vollständig aus Fehlwerten bestehen.

Für Säulen, Balken und Linien hat eine plausible Kategorie Vorrang. Unter den quantitativen Spalten kann eine Zeit- oder explizite X-Spalte die unabhängige Variable liefern. Ein XY-Diagramm benötigt numerische Koordinaten. Konkurrierende Rollen, mehrere Kategorien oder unterschiedliche Einheiten führen zur vorhandenen Datenzuordnung. Eine unbekannte Überschrift mit fortlaufenden ganzen Zahlen neben einer Messgröße reicht allein nicht für eine sichere fachliche Entscheidung.

Beim Anlegen hält Folio eine erkannte Kennung als kategoriale Achse fest. Dadurch bleiben auch „1“, „2“ und „10“ bei einem Wechsel zum Liniendiagramm gleich weit voneinander entfernt. Ein ausdrücklich numerisches Punktdiagramm verwendet weiterhin Zahlenkoordinaten. Die Zuordnung speichert unverändert stabile Spaltenreferenzen. Bestehende Dokumente werden beim Öffnen nicht neu interpretiert.

## Nachkorrektur 0.9.3

Der Renderer trennt im gemeinsamen Diagrammlayout die X-Prüfung nach Skala. Numerische Linien und XY-Punkte erfordern ein endliches numerisches X. Ausdrücklich kategoriale Linien übernehmen nichtleere Beschriftungen wörtlich. In der automatischen Erkennung sind geschlossene Zahlenintervalle mit Binde-, Gedanken- oder Minuszeichen Kategorien. Die numerische Prüfung des Y-Messwerts bleibt auf allen Achsen gleich.

Der Zuordnungsvorschlag bewertet die Spaltenrolle getrennt vom Zellinhalt. Hinweise auf die unabhängige Variable in der Überschrift haben Vorrang. Messüberschriften und Maßeinheiten erhalten die Bindung einer Reihe auch bei Text anstelle erster Messwerte. Unbekannte Angaben können die Zuordnung öffnen. Notizen und unbenutzte Spalten ergeben für sich keine Messreihe.

Beim Entfernen einer Reihe werden explizite Indizes nachgeführt. Entfällt die letzte gewählte Reihe, fällt die Ansicht auf die automatische Auswahl zurück. Dieselbe Regel greift bei alten leeren Auswahlen oder wenn die gewählten Reihen zur aktuell dargestellten Einheit nicht passen. Verfügbare Rohwerte bleiben unverändert. Die abgeleitete Bibliotheksvorschau hat eine neue Versionskennung.

Vollbildbefehle erhalten im Renderer eine laufende Nummer. Nur der zuletzt erteilte Befehl darf nach einer verspäteten Antwort den Fensterzustand aufräumen. Bei abgebrochenem nativem Start ordnet Folio die Rückkehr auch dann an, wenn die Antwort auf den Eintritt noch aussteht. Ein selbst geöffneter macOS-Vollbild-Space bleibt durch den bestehenden Adapter geschützt.

## Diagrammlayout und Live-Vorbereitung ab 0.9.2

`chartLayout` berechnet aus Daten, Einheit, Reihenauswahl, Schriftmaßen und Objektbreite den Platz für Titel, Status, Achsen, Legende und Zeichenfläche. `chartMinHeight` übernimmt diese Untergrenze für Objektgeometrie und Transformation. `ChartArt` verwendet dieselben Koordinaten für Editor, Live, Vorschau und PDF. Der gezeichnete Bereich behält mindestens 52 Folieneinheiten Höhe. Die Bibliothek erzeugt ihre abgeleiteten Vorschaubilder bei Bedarf neu.

Die Tabellenbindung nutzt weiterhin stabile Spalten- und Zeilenkennungen. `suggest` bewertet die erste Zeile und Messspalten getrennt. Hinweise in der Überschrift und in den Daten entscheiden, ob eine leere Spalte als vorbereitete Reihe behandelt wird. `xKind` unterscheidet Zahlen, Textkategorien, fehlende und ungültige X-Werte. Die optionale Reihenauswahl `visibleSeries` beschränkt die Darstellung. Beim Entfernen einer Quellspalte werden ihre Indizes nachgeführt. Unveränderte Dokumente benötigen keine Migration. Zahlen und Einheiten werden bei der Auswahl nicht umgerechnet.

Die Vorbereitung ist abbrechbar. Vollbild, Ressourcenprüfung und Schriftinitialisierung haben eigene Zeitgrenzen. Die Zeit für eine bewusste Entscheidung im Warnungsdialog wird getrennt behandelt. `folio:live-phase` meldet die Phasen im Fenster für die Laufzeitmessung. Das Folio-Studio schaltet sein macOS-Fenster über Electron in das einfache Vollbild und bestätigt die Rückkehr, bevor der Editor freigegeben wird. Ein von der Lehrkraft zuvor geöffneter Vollbild-Space bleibt erhalten. Browser und SCORM verwenden die vorhandene Web-Vollbildschnittstelle.

## Gemeinsame Diagrammgrenzen und Zuordnung ab 0.9.1

Die Vorschau verwendet die gespeicherten Objektmaße. Die gemeinsame Geometrie prüft bei jedem Ziehvorschlag Breite, Höhe und Platz für die Legende. Dieselbe Regel gilt beim Einlesen und Übernehmen einer Änderung. Der Transformationspfad verwendet den gegenüberliegenden Anker der tatsächlichen Auswahl auch bei Drehung, Gruppen und magnetischer Ausrichtung. Beim verkleinerten Folientransfer begrenzen Diagramme den Maßstab ihrer Gruppe. Der Gruppenmittelpunkt wird in die Zielfolie projiziert.

Die Datenbindung hält X-Spalte, Reihen und gegebenenfalls Kopfzeile und Messbereich über stabile Kennungen. Nach dem Entfernen der Kopfzeile entfernt die Synchronisation den Verweis und übernimmt die letzten Überschriften anhand der Spaltenkennungen. Ein neu zugeordneter Bereich ersetzt nur die Bindung und den Datenstand desselben Diagrammobjekts. Alte Linien mit explizit gespeicherter kategorialer Achse behalten diese. Neue Dokumente können automatische, numerische oder kategoriale X-Achsen ausdrücklich unterscheiden.

Editor, Live-Betrieb, Bibliotheksvorschau und PDF verwenden dieselbe SVG-Darstellung. Eindeutige Einheiten in runden oder eckigen Klammern werden verglichen. Es gibt keine automatische Umrechnung. Die Auswahl der Einheit verändert die Darstellung, sämtliche Quelldaten bleiben erhalten. Für die Zahl der dargestellten Reihen reserviert die Legende Platz. Unleserlich helle oder zu ähnliche Reihenfarben erhalten kontrastierende Ersatzfarben auf dem weißen Diagrammhintergrund.

## Diagramme und lokale Datenbindung ab 0.9

Ein Diagramm ist ein gewöhnliches Folienobjekt mit optionalem Titel, Achsentexten, Serienfarben und einer Matrix aus Zeichenketten. Die erste Zeile enthält Überschriften. Originalschreibweise, ungültige Einträge, leere Werte und Null bleiben im Dokument unterscheidbar. Bei der Darstellung werden Zahlen streng interpretiert. Säulen und Balken beziehen die Nulllinie ein. Linien werden an fehlenden Punkten unterbrochen. XY-Punkte verwenden zwei numerische Skalen. Die Achsenberechnung skaliert Werte vor der Differenzbildung und unterstützt auch sehr unterschiedliche Größenordnungen.

Erst die erste Verbindung ergänzt eine Tabelle um stabile Zeilen- und Spaltenkennungen. Eine Bindung besteht aus Tabellen-ID, X-Spalte, geordneten Messspalten und gegebenenfalls Kopfzeile und festen Messzeilen. Ohne feste Messzeilen umfasst sie auch später ergänzte Zeilen. Strukturänderungen erhalten bestehende Kennungen. Duplikate erhalten neue. Nach einem Dokumentbefehl aktualisiert Folio alle gebundenen Datenkopien im selben Undo-Schritt. Eine verschwundene Quelle oder X-Spalte löst die Bindung und erhält den letzten Datenstand. Wenn nur eine von mehreren Y-Spalten entfällt, bleiben die übrigen Spalten anhand ihrer Identität zugeordnet.

Beim gemeinsamen Kopieren oder Folientransfer wird die Tabellen-ID mit abgebildet. Ein isoliert in ein anderes Projekt übernommenes Diagramm enthält seine eigenen Daten. Die bestehende Infrastruktur übernimmt Gruppierung, Ebenen, Transformation, lokale Versionen und Live-Kopien. Editor, Präsentation, Browser, Offline-SCO, PDF und Katalogvorschaubild verwenden dieselbe SVG-Darstellung. Nur die kleine Katalogminiatur wird gerastert. Es gibt keine neue Netzwerkverbindung und keine zusätzliche Diagrammbibliothek.

## Auswahlmenüs und Bilder

Die gemeinsame Komponente `Floating` platziert Menüs außerhalb der abschneidenden Seitenleiste im aktuellen Dialog, Vollbild oder Dokument. Sie berücksichtigt den sichtbaren Ausschnitt bei Zoom, Scrollen und Fensteränderungen. Bei Platzmangel wechselt die Ausrichtung, große Listen bleiben innerhalb des Fensters scrollbar. Bild- und Werkzeugschaltflächen tragen deutsche Titellabels für die nativen Maus-Hinweise. Bei Bildern speichern `cropX`, `cropY` und der optionale `cropZoom` den nichtdestruktiven Ausschnitt. Fehlender Zoom entspricht Faktor eins. Bestehende Anpassungen und PDF-Quellen bleiben gültig. Eine separate Vorschauversion ermöglicht die Aktualisierung abgeleiteter Katalogbilder ohne Umschreiben persönlicher Projekte.

## Textdarstellung und Unterrichtsbereitschaft

Die optionale Formeigenschaft `verticalAlign` speichert `top`, `middle` oder `bottom`. Fehlt sie, zentriert der Renderer die Beschriftung. Bibliotheksminiaturen brechen Beschriftungen in der verfügbaren Breite um und drehen den Text von Verbindungen unabhängig vom Linienwinkel zurück. Der versionierte Katalog baut seine Vorschaubilder aus den Projektdateien neu auf.

`readabilityIssues` misst Tabellenzellen und Beschriftungen mit denselben React-Komponenten, Schriftdateien und CSS-Maßen wie die Folie. Die Prüfung wartet auf die verwendeten Schriften und bezieht globale Elemente sowie aufgelöste Verbindungen ein. Sie prüft jede Folie an der Dokumentgröße unabhängig vom Editorzoom. Editorhinweise und Unterrichtsprüfung nutzen dieselben Kriterien. Alle Hinweise sind abgeleitete Ansichten und werden nicht im Projekt gespeichert. Die gemeinsame Tastenzuordnung reserviert im Live-Modus die Präsentationsbefehle. Ein aktives Textfeld verarbeitet seine eigenen Eingaben.

## Dokument und Darstellung

Electron stellt lokale Dateien über den sicheren Ursprung `folio://studio` bereit. Der React-Renderer enthält Editor, Bibliothek und Live-Präsentation. TypeScript beschreibt die Datengrenzen. Der Renderer läuft mit Context Isolation, Sandbox und deaktivierter Node-Integration. Die Preload-Brücke benennt einzelne Operationen für die Materialbibliothek, Projektstände, native Dateidialoge und PDF-Ausgabe. Jede IPC-Operation prüft das Hauptfenster und den Ursprung des aufrufenden Frames. Das Referentenfenster wird als lokale zusätzliche Ansicht geöffnet.

`src/model.ts` definiert das Projektformat Version 2 und seine Version-1-Eingabe. Eine Datei enthält Projekt-ID, Titel, logische Breite und Höhe, geordnete Folien und eine Medientabelle. Jede Folie enthält Notizen, Hintergrundfarbe, eine optionale eingebettete Hintergrundbild-Referenz und geordnete Elemente. Der gespeicherte Folienname aus Version 1 bleibt beim Lesen älterer Projekte als Metadatum erhalten. Ein Element hat unter anderem ID, Rechteck, Drehung, Deckkraft, Sichtbarkeit, optionale Gruppe und Fixierung. Text, Grundformen, Bild und Timer ergänzen diesen gemeinsamen Kern. Das gemeinsame Modul `layers.ts` bestimmt die Zeichenreihenfolge für alle Typen. Es liest bestehende Projekte in Array-Reihenfolge. Eine optionale ID-Liste je Folie ordnet auch folienübergreifende Objekte in denselben Stapel ein. Ein Schritt nach vorne oder hinten bewegt eine Auswahl über einen benachbarten Stapelplatz und erhält ihre innere Reihenfolge. Die beiden Endbefehle verschieben sie an den jeweiligen Rand. Die Ebenenbefehle des Objektkontextmenüs verwenden diese Operationen. Bilder referenzieren eingebettete Daten über lokale IDs. Kopien erhalten neue eindeutige Element- und Gruppen-IDs.

`readDoc` prüft die Version, Geometrie, Identitäten und Medienreferenzen und bereinigt importierten Text. Die Ausgaben der Validierung werden im Editor, bei Wiederherstellungen und bei der Migration tatsächlich verwendet. Unbekannte Versionen werden beim Import zurückgewiesen. Die Dokumentgröße ist Teil des Formats. Der Editor erzeugt neue Präsentationen im Format 16:9.

`SlideSurface` zeichnet alle Elemente im Koordinatensystem des Dokuments. Editor, Live-Fläche, Miniaturen, Referentenfenster und PDF verwenden dieselbe Komponente. Für die direkte Manipulation rechnet sie Zeigerkoordinaten in Folienkoordinaten um. Bewegungen und Größenänderungen bilden beim Loslassen jeweils einen Undo-Schritt. Sichtbare Ausrichtungslinien folgen Kanten und Mittelpunkten. Alt unterdrückt das Einrasten für den aktuellen Zug. Die Textbearbeitung gruppiert Eingaben bis zum Verlassen des Textfelds in einem Undo-Schritt und sichert bereits während der Eingabe.

Der 76 Pixel hohe Miniaturstreifen ist in `Filmstrip.tsx` gekapselt. Er unterstützt horizontales Scrollen, Drag-and-drop, Tastatur und Kontextmenü. Die 218 Pixel breite Seitenleiste enthält Einfügen und die konkreten Eigenschaften der aktuellen Auswahl in einem vertikal scrollbaren Bereich. In kleinen Fenstern startet sie eingeklappt. Eine Elementauswahl verändert ihre Breite nicht. `ResizeObserver` passt die Folienfläche beim Ein- und Ausklappen an. Programmfarben und Dokumentfarben haben getrennte Quellen.

## Genau zwei Betriebsmodi

| Zustand | Dokument | Bedienung und Sicherung |
| --- | --- | --- |
| Editor | Aktives Bibliotheksprojekt | Änderungen und Medien werden lokal automatisch gespeichert. |
| Live-Präsentation | Eigene Kopie des gewählten Projekts | Direkte Folienbearbeitung, Widgets und Navigation stehen gemeinsam zur Verfügung. Änderungen, aktuelle Folie und Timer-Endzeiten werden als Sitzung gespeichert. |

`useStudio` leitet den Betriebsmodus aus der Existenz der Live-Sitzung ab. Die Sichtbarkeit der Werkzeuge ist ein lokaler UI-Wert. Ein- oder Ausblenden wechselt weder das Dokument noch die Uhr. Das optionale Referentenfenster greift über ein React-Portal auf dieselbe Sitzung zu. Seine Navigation wirkt unmittelbar auf die Publikumsansicht. Wird es geschlossen, läuft die Präsentation weiter.

Beim Abschluss veröffentlicht der native Schreiber die gewählte Bibliotheksänderung und schließt anschließend die lokale Sitzung. Im Browser übernimmt dies eine IndexedDB-Transaktion. Übernehmen ersetzt das bestehende Dokument unter seiner ID, Verwerfen entfernt die Sitzung, und die Unterrichtsfassung erhält eine neue Projekt-ID. Ein neuer Vortrag beginnt mit den im Dokument konfigurierten Timerdauern. Eine Wiederaufnahme der laufenden Sitzung erhält dagegen auch Pausen und Endzeiten.

## Widget-Verhalten und responsives Layout

Die dauerhaften Countdown-Eigenschaften liegen am Element. Startzustand, verbleibende Zeit und absoluter Endzeitpunkt liegen separat nach Element-ID in der Sitzung. Die Anzeige berechnet die Differenz zur aktuellen Uhrzeit. Eine verzögerte Animation, ein Folienwechsel und das Umschalten zwischen Layouts beeinflussen diese Berechnung nicht. Pausieren friert die Differenz ein. Eine Zeitkorrektur verschiebt beim laufenden Timer die Deadline. Bei null endet der Lauf. Nach einer Verlängerung eines bereits abgelaufenen Timers ist ein bewusster Start erforderlich. Die Option „Auf allen Folien“ projiziert dasselbe Widget auf weitere Folien.

`src/widgets/layout.ts` misst das tatsächlich angezeigte Element und berücksichtigt den Zoom der Folie. Der Countdown benutzt diesen gemeinsamen Messwert auch während eines Größenänderungsgestus. Bei einem Seitenverhältnis ab 1,55 und mindestens 225 × 152 sichtbaren CSS-Pixeln öffnet sich die seitliche Minuten-/Sekundenbedienung. Die vier Tasten haben jeweils mindestens 44 × 44 sichtbare CSS-Pixel. Unterhalb des Platzbedarfs für die Ringbedienung öffnet eine Berührung ein größeres Eingabefenster. Statische Vorschauen und PDFs zeigen den Stand ohne Bedientasten.

Ein Druck löst einen unmittelbaren Schritt aus. Nach 420 ms beginnt die Wiederholung im Abstand von 140 ms. Pointer Capture, Loslassen, Abbruch des Gestus, Fokusverlust und Abbau der Bedienelemente begrenzen die Wiederholung. Tastaturaktivierung benutzt dieselben Zeitoperationen.

Für spätere Widgets gilt dieselbe Schnittstelle zwischen Layout und fachlichem Zustand. Eine Uhr könnte in einem breiten Rahmen zusätzlich das Datum zeigen. Eine einfache Arbeitsampel braucht für ein anderes Seitenverhältnis lediglich eine andere Anordnung ihrer vorhandenen Signale. Eigene Layouts sind sinnvoll, wenn der verfügbare Platz eine konkrete Aufgabe erleichtert. Sie erhalten denselben Widget-Typ und dieselbe Laufzeitinstanz.

## Speicherung, Medien und Ausgabe

Die Desktopbibliothek veröffentlicht einzelne portable Projekt- und Ordnerrevisionen. Der Renderer übergibt Änderungen an einen serialisierten Schreiber. Die getrennte Sitzungsdatei hält bei einer Live-Wiederaufnahme auch die ursprüngliche Bezugsrevision fest. Im Browser schützt die Web Locks API den IndexedDB-Schreiber. Electron verwendet zusätzlich eine Einzelinstanzsperre. [Dateistruktur, Konfliktbehandlung und Wiederherstellung](Speicherung.md)

PDF.js liefert Vorschauen. Originalressourcen und Seitenangaben sind separat referenziert. Der native PDF-Export verbindet die vom gemeinsamen Renderer gedruckten Folio-Ebenen mit direkt eingebetteten Quellseiten. [Ausgabepfade, Schriften und Grenzen](Schriften-und-PDF.md)

PPTX-Import, externe Diagrammverbindungen und die mobile Fernbedienung haben eigene künftige Adapter am Dokument- beziehungsweise Befehlsmodell. Die lokale Dokumentenkamera nutzt den gemeinsamen Objektrahmen. Die QR-Kopplung mit einem fremden Gerät wird getrennt erprobt.

Die HTML-Schnittstelle verwendet dieselbe Ebenensteuerung. Bibliotheksimport, Berechtigungen und Lebensdauer laufender Instanzen sind in getrennten Desktopdiensten umgesetzt. [Integrationsplan und Abnahmekriterien](HTML-Anwendungen.md)

## Plattformvertrag für neue Widgets

Objektmodell, Timerzustand, Eingabe und Darstellung gehören in den gemeinsamen browserfähigen Live-Kern. Dateizugriff, Kamera, Sitzungsablage und Export erhalten austauschbare Adapter mit expliziter Fähigkeitsabfrage. Ein Widget beschreibt benötigte Fähigkeiten und seine Ersatzdarstellung. Desktop und SCO verwenden denselben Live-Einstieg. [Verbindlicher SCORM-Plan](SCORM.md)

## Katalog, Ressourcen und Ausführungsorte ab 0.3

Der native Materialadapter hält pro Projekt eine geprüfte Revisionskennung, Suchmetadaten, Folienzahl und eine WebP-Vorschau bis 192 × 128 Pixel. Beim Start gelangt nur das aktive Projekt vollständig in den Editor. Beim Wechsel wartet Folio auf laufende Schreibvorgänge, lädt die angeforderte Revision und gibt die vorherige Dokumentansicht sowie ihren Undo-Verlauf frei. Geänderte Dateikennungen lösen eine erneute Inhaltsprüfung aus. Der lokale Katalog lässt sich aus den Originalen neu aufbauen. Eine fehlende bekannte Publikation bleibt mit Warnung über den letzten gültigen lokalen Stand zugänglich. Nur die Lehrkraft kann eine neue Fassung veröffentlichen.

Dokument-ID, kanonischer Zweig und genaue Revision verbinden Referenzen auf Präsentationen und Ordner. Der offene lokale Stand und die Sitzung bleiben ihrer Bearbeitungslinie zugeordnet, wenn konkurrierende Fassungen eintreffen. Der Integritätsvergleich einer Gesamtsicherung umfasst erwartete Projektköpfe, Anwendungskarten, Revisionen und Binärressourcen. Eine frische Leserinstanz prüft die Kopie vor ihrer atomaren Veröffentlichung.

Die Anwendungsbibliothek speichert Binärdaten als SHA-256-Objekte unter `.folio-apps/blobs`. Ein versioniertes Manifest bildet relative Ressourcenpfade auf Hashes ab. Anwendungskarten und Folienobjekte verweisen auf eine genaue Manifestrevision und einen Einstiegspunkt. Der Projekttransport bündelt bei Bedarf Dokument, Manifeste und benötigte Binärdateien in einer einzelnen `.folio`-Datei. Klassische Bild- und PDF-Projekte behalten ihr lesbares Format. Ein Vorteil einer zusätzlichen Datenbank wurde im Lastversuch nicht nachgewiesen.

Der Desktopadapter öffnet Anwendungen unter getrennten lokalen Ursprüngen. `Application` bettet ihren Frame innerhalb des gewöhnlichen Objekts ein. Dieselbe React-Komponente bleibt bei Größenänderung und Ebenenwechsel montiert. Die Malreihenfolge folgt den CSS-Stapelpositionen. Für Miniaturen, Druck und Referentenansicht zeichnet Folio das gespeicherte Vorschaubild oder den Anwendungsnamen. Der SCORM-Einstieg initialisiert dieselbe Live-Oberfläche mit flüchtigem Zustand und einem eigenen LMS-Adapter. Neue Widgets verwenden das browserfähige Dokument- und Ebenenmodell.

## Unterrichtsvorbereitung und Ressourcenprüfung

Eine Folienauswahl erzeugt eine in sich vollständige, flüchtige Dokumentkopie. Sie enthält die betroffenen Folien, klassische Medien und die tatsächlich sichtbaren globalen Elemente. Beim Einfügen vergibt Folio neue Folien-, Objekt- und Gruppenkennungen, setzt Ebenenreihenfolgen und Verbindungsziele neu und löst Medienkollisionen auf. Innerhalb desselben Dokuments bleibt ein globales Element einmal vorhanden. Bei unterschiedlichen Dokumentformaten werden übernommene Objekte proportional eingepasst. Anwendungsrevisionen bleiben an ihre unveränderlichen Hashes in der Materialbibliothek gebunden. Der Export der Auswahl verwendet die vorhandenen Projekt- und PDF-Dienste. Ein portables Projekt mit Anwendungen bündelt die erforderlichen Revisionen für den Transport in eine andere Bibliothek.

Die Formatübertragung verwendet eine Positivliste pro Objekttyp. Die Bildzwischenablage nutzt das native Paste-Ereignis und denselben Import wie Bilddateien. Ein Kopiervorgang in Folio markiert den Inhalt der Betriebssystem-Zwischenablage, damit der Editor Objekt- und Folienkopien der laufenden Sitzung wiedererkennt.

Der Unterrichtsbereitschaftscheck prüft die Ressourcen des gewählten Projekts beim Öffnen beziehungsweise vor dem Live-Start. Der Desktop prüft Manifest und Einstiegspunkt, liest benötigte Binärdateien einzeln und merkt sich erfolgreich geprüfte Dateistände in einem begrenzten Cache. Beim gezielten Check werden klassische Medien mit dem vorhandenen Bild- und PDF-Leser validiert. Ein fehlender Build erhält einen verständlichen Hinweis. Der Katalog bleibt bedarfsgesteuert.

## Dateieingabe, Auswahl und Unterrichtstafel

`src/file-import.ts` verbindet die vorhandenen Bild- und PDF-Leser mit der Betriebssystemablage. Der Ablagepunkt wird aus dem aktuellen Darstellungsrechteck der Folie in Dokumenteinheiten umgerechnet. Das Einlesen und die Seiten- oder Einstiegsauswahl sind abgeschlossen, bevor ein gemeinsamer Dokument- und Historienschritt die Elemente einfügt. Im Desktopadapter gelangen HTML-Ressourcen über denselben geprüften Revisionsspeicher wie beim Bibliotheksimport in das Material. Ein Ordner erhält seine relative Verzeichnisstruktur. Zukünftige Audio- und Videoleser liefern dieselbe Struktur aus Medien, Elementen und optional neuen Folien.

`src/geometry.ts` berechnet die achsenparallelen äußeren Grenzen gedrehter Objekte. Mehrfachauswahl und Gruppen verwenden denselben Rahmen für Verschieben, Skalieren und Einrasten. Die Toleranz beträgt sechs sichtbare CSS-Pixel. Für gleiche Abstände werden benachbarte Objekte mit Überlappung auf der jeweils anderen Achse berücksichtigt. Hilfslinien und Auswahlrahmen gehören zur aktuellen Zeigergeste. Bei Kopien reservieren Objekt-, Gruppen-, Medien-, Dokument- und Folienkennungen denselben Namensraum. Kopierte Timer und Anwendungsinstanzen erhalten neue Objektkennungen.

`ink` speichert Werkzeug, Farbe, Breite, lokale Stützpunkte und Ursprungsmaße. Die gemeinsame Objektgeometrie positioniert den SVG-Strich in der Folie und im Druck. Beim Zeichnen sammelt die Eingabefläche Pointer-Ereignisse und aktualisiert die Vorschau pro Bildschirmbild. Ein abgeschlossener Strich beziehungsweise Radierzug erzeugt einen Historieneintrag. Zeitnah aufeinanderfolgende Tafeländerungen teilen sich einen Speichervorgang. Laserpunkt und Verdunklung leben im Ansichtsstatus.

`reveal` gibt den Einblendschritt eines Objekts an. Fehlende Angabe und null bedeuten sofortige Sichtbarkeit. Der aktuelle Schritt gehört zur Live-Sitzung und bleibt bei Wiederaufnahme erhalten. Die Sichtbarkeit ändert sich am bestehenden Element. Einblendungen, Tafelpalette und Verdunklung erhalten die laufende Anwendung und den Timer. Abdeckungen verwenden normale Formelemente und deren Ebenensteuerung.

## Gemeinsamer Transformationsrahmen

`src/transform.ts` berechnet aus der Ausgangsauswahl, dem aktiven Griff und der Zeigerbewegung ein Änderungsset pro Objekt-ID. Bei einem Einzelobjekt folgt der Rahmen den lokalen gedrehten Achsen. Die vier Eckgriffe projizieren den Zug auf die Diagonale. Die Seitengriffe projizieren ihn auf eine lokale Achse. Gegenanker, Textgröße und Formkontur leiten sich aus demselben Ausgangszustand ab. Der Renderer verwendet die berechneten Werte während des Ziehens und beim Loslassen. Eine abgeschlossene Bewegung erzeugt genau eine Dokumentänderung.

Die Mehrfachauswahl umfasst auch versteckte und noch ausstehende Gruppenmitglieder. Ein fixiertes Mitglied schützt die Auswahl vor einem gemeinsamen Zug. Bei seitlichen Zügen ändern sich der Abstand der Objektmittelpunkte und die Ausdehnung entlang der bearbeiteten Achse. Gedrehte Mitglieder behalten ihren Winkel. Wo sich die Änderung geometrisch nur durch eine Scherung erreichen ließe, begrenzt Folio die Größenänderung des Mitglieds und korrigiert die Position am gemeinsamen Gegenanker. Beim Einrasten prüft Folio die tatsächliche Endposition des aktiven Griffs. Beim Drücken speichert die Folie Auswahl, Maßstab und Einrastziele für den gesamten Zug. Die Vorschau basiert auf der Bewegung gegenüber dem Startpunkt. Beim Loslassen übernimmt Folio die zuletzt bei gedrücktem Zeiger berechnete Vorschau ins aktuelle Dokument. Das gilt auch für alle acht Skalierungsgriffe, Drehung und Linienendpunkte. Der Abschluss erfolgt vor der Ereignisverarbeitung in untergeordneten Bedienelementen. Ohne vorangehende Bewegung erzeugt das Loslassen keine Transformation. Dadurch kann auch ein nachträgliches Mausereignispaar nach einer Touch-Geste keine zweite Änderung auslösen. Die Einrasthilfe greift bis sechs Bildschirmpixel Abstand, korrigiert höchstens drei Pixel und hält kleine Bewegungen vom Startpunkt weg frei. Zwischen dicht benachbarten Hilfslinien fällt die Anziehung am Übergang auf null. Die Griffe bieten auch im Editor eine vergrößerte Trefferfläche für Boards, die einen Mauszeiger melden. Ein kurzer Fokuswechsel innerhalb des Fensters lässt die laufende Geste bestehen. Zeigerabbruch, Verlust der Zeigerbindung, Freigabe ohne zurückgekehrten Fokus, Fokuswechsel zu einem zweiten Folio-Fenster und Wechsel der Bearbeitungsfläche verwerfen die Vorschau.

Widget-IDs bleiben beim Transformieren erhalten. Das responsive Layout erhält die tatsächliche Anzeigegröße. Timer-Endzeit, laufender Anwendungsframe und Kameraaufnahme gehören jeweils ihrer bestehenden Instanz. In der Live-Präsentation steuert die Werkzeugleiste die Bearbeitung. Eine Generationskennung unterscheidet auch aufeinanderfolgende Unterrichtssitzungen derselben Projekt-ID. Der Dateiimport prüft sie vor der Ressourcenübernahme und vor der Dokumentänderung.

## Kameralaufzeit

`DocumentCamera` hält Stream, Kamerawahl und Canvas ausschließlich in der aktiven Ansicht. `capture.ts` trennt die browserfähige Videoaufnahme von der zusätzlichen nativen Freigabe. Der Electron-Hauptprozess beschränkt die zeitlich begrenzte Freigabe auf das Studiofenster und einen Videoeingang. Unterrichtsanwendungen behalten ihren eigenen Freigabepfad. Die Aufnahme endet beim Beenden, Gerätewechsel oder Abbau der Instanz. Ein bewusst eingefrorenes Bild bleibt bis zum Wechsel der Ansicht im Arbeitsspeicher. Statische Ansichten, Referentenansicht und PDF verwenden einen Kameraplatzhalter. Eine ausdrückliche Bildübernahme durchläuft die normale Medientabelle und Undo-Historie. Das Dateischema akzeptiert beim Kameraobjekt ausschließlich Präsentationseigenschaften. [Mobiler HTTPS- und WebRTC-Prototyp](Mobilgeraete.md)

## Datenfluss in Runde 07

Audio und Video halten eine geprüfte Revisionsreferenz in `Item.app`. Importierte Einzeldateien werden innerhalb ihrer Revision als `clip.<Endung>` benannt. Die Auswahl im Dateidialog und die Finder-Ablage führen durch `readDrop`. Der Renderer liest einen kurzen Containerkopf und probiert den lokalen Decoder mit einer flüchtigen Blob-URL. Die native Schicht liest die Originaldatei über einen Dateistream, prüft die Inhaltsadresse und veröffentlicht den vorbereiteten Bestand. Der Renderer erhält weder einen absoluten Pfad noch Binärdaten über IPC. Beim Start einer Wiedergabe verifiziert der native Adapter die Ressource und gibt eine instanzgebundene URL aus. Das Protokoll bedient Bytebereiche. Ausblenden oder Abbau der Instanz beendet die laufende Wiedergabe und widerruft den Token. Der SCO verwendet denselben Player mit paketrelativen URLs.

`TableData` enthält eine rechteckige Zellmatrix und relative Zeilen- und Spaltengewichte. Eine Zelle enthält Klartext und optional Ausrichtung und Hintergrund. Projektschrift und gemeinsame Geometrie liegen am Objekt. Zellabstände werden relativ zur Schriftgröße berechnet. TSV-Einfügen bearbeitet den Bereich atomar. Druck und Miniaturen montieren keine Eingabefelder oder Medieninstanzen.

Bei einer Verbindung bezeichnet jeder Endpunkt seine lokale Position im Linienrahmen. Eine Bindung ergänzt Ziel-ID und normierte Koordinate im gedrehten Zielrahmen. `connectors.ts` löst sie mit derselben Rechnung in Vorschau und Dokument auf und hält die zuletzt gültige Position für den Verlust des Ziels fest. Globale Linien können nur globale Ziele binden. Ketten von Linie zu Linie werden ausgeschlossen. Kopien und Folientransfers bilden interne IDs neu ab. Die acht Transformationsgriffe bleiben erhalten.

Die Mac-Entwicklungsfassung ist ad hoc ohne Hardened Runtime signiert. Die vorherige Kombination aktivierte Apples Library Validation für eingebettete Frameworks ohne gemeinsame Team-ID und konnte beim regulären Start scheitern. Sandbox, Context Isolation und Offline-Regeln von Electron bleiben aktiv. Eine spätere Verteilung mit Developer ID und Notarisierung benötigt eine eigene Signaturkonfiguration.

Für F8-02 projiziert die einachsige Gruppenänderung die gewünschte Streckung auf die scherungsfreie Richtung, welche die senkrechte Ausdehnung eines gedrehten Mitglieds erhält. Der Faktor fällt um 45° stetig auf null. Die Mindestgröße des Timers und der gegenüberliegende Anker bleiben erhalten. Bei F8-03 begrenzen `validGeometry`, `constrainGeometry` und `limitTranslation` die gemeinsam nutzbaren Werte. Der Transformationspfad begrenzt bereits die Vorschau und blendet eine Führung nur bei einem tatsächlich erreichten Ziel ein.

## Gestaltung, Vorlagen und Folienlinks ab Version 0.8

Das Format bleibt Version 2. `Doc.design` speichert nur ausdrücklich gesetzte Eigenschaften. `styleItem` verwendet Schrift, Größe und Textfarbe für Text- und Tabellenobjekte, Füllung und Kontur für Formen. Die Neuerstellung einer Folie liest die Hintergrundfarbe. Importierte und kopierte Folien behalten ihre Gestaltung. Die ausdrückliche Übertragung auf den Bestand ist eine einzige Dokumentänderung. Fixierte Elemente, individuell formatierte Textstellen und Zellfarben sowie Hintergrundbilder bleiben erhalten.

Eine persönliche Vorlage ist ein eigenständiges Einfolienprojekt mit `template.category`, Versionshistorie und den üblichen Bibliotheksressourcen. Der Katalog hält für geschlossene Vorlagen nur Metadaten und Vorschau bereit. Das Einfügen lädt die ausgewählte Revision, übernimmt sie über `insertSlides` und erzeugt neue Folien-, Objekt- und Gruppenkennungen. Verweise auf eingebettete Bilder und PDF-Originale werden umgesetzt, die inhaltsadressierten Versionen von Anwendungen und AV-Medien werden geteilt. Bei abweichendem Format werden Inhalt und Schrift proportional skaliert und zentriert. Geerbte globale Objekte werden mit ihrer Konfiguration übernommen und gelten auch im Ziel global. Uhrenstände, HTML-Laufzeitzustand und Medienpositionen sind keine Vorlagendaten.

`Item.link` enthält die Folien-ID des Ziels. Der Transfer reserviert die IDs sämtlicher Kopien vor der Umsetzung der Verweise. Ein innerhalb der Auswahl liegendes Ziel wird zur mitkopierten Folie umgebunden. Ein anderes Ziel bleibt beim Kopieren im selben Projekt erhalten, solange es existiert. Beim Transfer in ein anderes Projekt und bei einer eigenständigen Einfolienvorlage entfällt ein nicht enthaltenes Ziel. Das Löschen einer Folie löst eingehende Links in derselben Undo-Transaktion. Der gemeinsame Live-Renderer blendet nur bei ausgeschalteten Werkzeugen eine eigene Sprungschaltfläche ein.

Beim Einfügen in eine Tabelle liest Folio zuerst Zeilen, Zellen und Text aus einem inerten HTML-Fragment. Inhalte werden als Klartext abgelegt. Ohne HTML-Tabelle wertet der TSV-Leser Tabulatoren und Zeilenenden außerhalb gekapselter Felder aus und dekodiert verdoppelte Anführungszeichen. Ein Zellbereich wird vor der Übernahme auf die Tabellen- und Zellgrenzen geprüft. Die gemeinsame Tabellenaktualisierung bildet einen Undo-Schritt.

Das App-Symbol stammt aus `artwork/Folio.svg`. `node scripts/icon-mac.mjs` erzeugt auf macOS die eingecheckte ICNS-Datei mit zehn Größenvarianten und das PNG-Favicon. Der normale Build verwendet diese Dateien unverändert.

Die Tabellenstruktur bleibt Bestandteil des normalen Folienobjekts. Das Modul table-edit.ts berechnet Maße, Bereichsauswahl und Strukturbearbeitung. Beim Ziehen werden Zeigerdifferenzen um die Objektdrehung zurückgedreht und auf die Zoomstufe bezogen. Der Rasterstil reagiert während der Bewegung lokal. Erst beim Loslassen übernimmt das Dokument die Gewichte in einem Undo-Schritt. Abbruch verwirft die Vorschau. Die Griff- und Auswahlansicht wird nur an der bearbeiteten Tabelle erzeugt. Einfügen, Duplizieren, Löschen, Verteilen und gemeinsame Zellformatierung verwenden jeweils eine Dokumentänderung.

## Objektbearbeitung in 0.8.1

`transform.ts` berechnet die Vorschau und den abgeschlossenen Zug aus denselben Startkoordinaten. Beim Drehen behält jedes Gruppenmitglied seine Maße. Seine Mitte dreht sich um die gemeinsame Auswahlmitte. Der Zug erzeugt einen Eintrag im Undo-Verlauf. `table-layout.ts` ermittelt Mindestmaße einschließlich aller Rahmenlinien und teilt den verfügbaren Platz nach Gewichten auf. Ein knappes Zellmaß wird zuerst auf sein Minimum gesetzt. Ältere zulässige Dokumente werden beim Lesen im Speicher angepasst. Innere Trennlinien verändern zwei benachbarte Gewichte. Strukturänderungen und der Objektrahmen teilen sich die Mindestmaße.

Formen verwenden dieselbe bereinigte HTML-Beschriftung und Textkomponente wie Textobjekte. `shape-label.ts` legt die Textfläche anhand der Form oder der tatsächlichen Wegmitte einer Verbindung fest. Kopieren, Gruppen, Folienwechsel und Vorlagen transportieren das eine Formobjekt. Der statische PDF-Druck verwendet die gesetzte Beschriftung. Die Katalogminiatur ist eine vereinfachte Vorschau.

`cover` ist optional an Formen und Text. Bestehende Formabdeckungen tragen dieses Feld bereits. `useStudio` hält aufgedeckte Objekt-IDs nur im Speicher der aktuellen Live-Sitzung. Der gemeinsame Undo-Verlauf kann eine Sichtbarkeitsänderung oder eine Dokumentbearbeitung zurücknehmen. Eine Aufdeckung erzeugt keine Projektrevision. Einblendschritt und Folienlink bleiben eigene Felder. Im sauberen Live-Modus hat die Aufdeckung Vorrang vor einem Link, bei aktivem Tafelwerkzeug die Tafeleingabe.

Der Einfügepfad von Einzelfolienvorlagen lokalisiert die kopierten globalen Objekte. Beim normalen Folientransfer bleibt die globale Platzierung erhalten. Beide Pfade remappen IDs, Gruppen, Verbindungsziele und Ebenen.


## Bildschirmtastatur und Textstile

Die Tastatur richtet sich nach dem tatsächlich fokussierten Eingabefeld. Normale Text- und Zahlenfelder erhalten sie über die zentrale Fokuserkennung. Die Kopfzeile greift bei formatierten Texten auf die aktuelle Browserauswahl zu. Ein markierter Abschnitt erhält den Stil sofort, an einer Einfügemarke gilt er für weitere Zeichen. Beim Einlesen ist als Stilattribut ausschließlich eine geprüfte Schriftgröße von 6 bis 160 Pixeln an einem Schrift-Tag zulässig.

Für einzelne Beschriftungen verbindet `labelRef` das Feld mit seinem aktuellen Stil und der passenden Änderungsfunktion. Ohne diese Verbindung bietet ein einfaches Feld nur die Eingabe an. Benannte Tabellenzellen, Timer und Diagrammtexte nutzen optionale Stile. Bei verbundenen Datenreihen folgt der Legendenstil der Spaltenidentität. Die Methoden verwenden ihre vorhandenen getrennten Schlüssel für Dimensionen, Skalen, Gruppen und Legende. Vorhandene Dokumente benötigen keine Umwandlung.

### Berliner Uhrzeit

Unter „Weitere Zeitwerkzeuge“ fügt „Uhrzeit“ ein Zeitobjekt mit der optionalen Eigenschaft `wallClock` ein. Vorhandene Timer ohne diese Eigenschaft bleiben Countdowns. Die Uhr liest die Systemzeit und formatiert sie lokal mit `Europe/Berlin` im 24-Stunden-Format. Sie aktualisiert die Anzeige zur vollen Minute sowie bei Rückkehr zum Fenster. Sie verändert weder den Dokumentstand noch die Objektgeometrie und löst kein Signal aus. Eine im Live-Modus eingefügte Uhr gilt wie ein spontaner Timer zunächst für die aktuelle Folie und die laufende Stunde.
