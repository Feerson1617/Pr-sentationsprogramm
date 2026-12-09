# Architektur

## Dokument und Darstellung

Electron stellt lokale Dateien über den sicheren Ursprung `folio://studio` bereit. Der React-Renderer enthält Editor, Bibliothek und Live-Präsentation. TypeScript beschreibt die Datengrenzen. Der Renderer läuft mit Context Isolation, Sandbox und deaktivierter Node-Integration. Die Preload-Brücke bietet genau einen nativen Dienst zum Speichern des gedruckten PDFs an. Das Referentenfenster wird als lokale zusätzliche Ansicht geöffnet.

`src/model.ts` definiert das Projektformat Version 1. Eine Datei enthält Projekt-ID, Titel, logische Breite und Höhe, geordnete Folien und eine Medientabelle. Jede Folie enthält Notizen, Hintergrundfarbe, eine optionale eingebettete Hintergrundbild-Referenz und geordnete Elemente. Der gespeicherte Folienname aus Version 1 bleibt beim Lesen älterer Projekte als Metadatum erhalten. Ein Element hat unter anderem ID, Rechteck, Drehung, Deckkraft, Sichtbarkeit, optionale Gruppe und Fixierung. Text, Grundformen, Bild und Timer ergänzen diesen gemeinsamen Kern. Das gemeinsame Modul `layers.ts` bestimmt die Zeichenreihenfolge für alle Typen. Es liest bestehende Projekte in Array-Reihenfolge. Eine optionale ID-Liste je Folie ordnet auch folienübergreifende Objekte in denselben Stapel ein. Ein Schritt nach vorne oder hinten bewegt eine Auswahl über einen benachbarten Stapelplatz und erhält ihre innere Reihenfolge. Die beiden Endbefehle verschieben sie an den jeweiligen Rand. Sowohl Kontextmenü als auch Seitenleiste verwenden dieselben Operationen. Bilder referenzieren eingebettete Daten über lokale IDs. Kopien erhalten neue eindeutige Element- und Gruppen-IDs.

`readDoc` prüft die Version, Geometrie, Identitäten und Medienreferenzen und bereinigt importierten Text. Eine zukünftige Formatmigration gehört vor die Validierung und muss durch Rundlauftests für jede unterstützte frühere Version gedeckt sein. Unbekannte Versionen werden beim Import zurückgewiesen. Die Dokumentgröße ist Teil des Formats. Der Editor erzeugt neue Präsentationen im Format 16:9.

`SlideSurface` zeichnet alle Elemente im Koordinatensystem des Dokuments. Editor, Live-Fläche, Miniaturen, Referentenfenster und PDF verwenden dieselbe Komponente. Für die direkte Manipulation rechnet sie Zeigerkoordinaten in Folienkoordinaten um. Bewegungen und Größenänderungen bilden beim Loslassen jeweils einen Undo-Schritt. Sichtbare Ausrichtungslinien folgen Kanten und Mittelpunkten. Alt unterdrückt das Einrasten für den aktuellen Zug. Die Textbearbeitung gruppiert Eingaben bis zum Verlassen des Textfelds in einem Undo-Schritt und sichert bereits während der Eingabe.

Der 76 Pixel hohe Miniaturstreifen ist in `Filmstrip.tsx` gekapselt. Er unterstützt horizontales Scrollen, Drag-and-drop, Tastatur und Kontextmenü. Die 218 Pixel breite Seitenleiste enthält Einfügen und die konkreten Eigenschaften der aktuellen Auswahl in einem vertikal scrollbaren Bereich. In kleinen Fenstern startet sie eingeklappt. Eine Elementauswahl verändert ihre Breite nicht. `ResizeObserver` passt die Folienfläche beim Ein- und Ausklappen an. Programmfarben und Dokumentfarben haben getrennte Quellen.

## Genau zwei Betriebsmodi

| Zustand | Dokument | Bedienung und Sicherung |
| --- | --- | --- |
| Editor | Aktives Bibliotheksprojekt | Änderungen und Medien werden lokal automatisch gespeichert. |
| Live-Präsentation | Eigene Kopie des gewählten Projekts | Direkte Folienbearbeitung, Widgets und Navigation stehen gemeinsam zur Verfügung. Änderungen, aktuelle Folie und Timer-Endzeiten werden als Sitzung gespeichert. |

`useStudio` leitet den Betriebsmodus aus der Existenz der Live-Sitzung ab. Die Sichtbarkeit der Werkzeuge ist ein lokaler UI-Wert. Ein- oder Ausblenden wechselt weder das Dokument noch die Uhr. Das optionale Referentenfenster greift über ein React-Portal auf dieselbe Sitzung zu. Seine Navigation wirkt unmittelbar auf die Publikumsansicht. Wird es geschlossen, läuft die Präsentation weiter.

Beim Abschluss wird die Sitzung zusammen mit der gewählten Bibliotheksänderung in einem IndexedDB-Schreibvorgang gespeichert. Übernehmen ersetzt das bestehende Dokument unter seiner ID, Verwerfen entfernt die Sitzung, und die Unterrichtsfassung erhält eine neue Projekt-ID. Ein neuer Vortrag beginnt mit den im Dokument konfigurierten Timerdauern. Eine Wiederaufnahme der laufenden Sitzung erhält dagegen auch Pausen und Endzeiten.

## Widget-Verhalten und responsives Layout

Die dauerhaften Countdown-Eigenschaften liegen am Element. Startzustand, verbleibende Zeit und absoluter Endzeitpunkt liegen separat nach Element-ID in der Sitzung. Die Anzeige berechnet die Differenz zur aktuellen Uhrzeit. Eine verzögerte Animation, ein Folienwechsel und das Umschalten zwischen Layouts beeinflussen diese Berechnung nicht. Pausieren friert die Differenz ein. Eine Zeitkorrektur verschiebt beim laufenden Timer die Deadline. Bei null endet der Lauf. Nach einer Verlängerung eines bereits abgelaufenen Timers ist ein bewusster Start erforderlich. Die Option „Auf allen Folien“ projiziert dasselbe Widget auf weitere Folien.

`src/widgets/layout.ts` misst das tatsächlich angezeigte Element und berücksichtigt den Zoom der Folie. Der Countdown benutzt diesen gemeinsamen Messwert auch während eines Größenänderungsgestus. Bei einem Seitenverhältnis ab 1,55 und mindestens 225 × 152 sichtbaren CSS-Pixeln öffnet sich die seitliche Minuten-/Sekundenbedienung. Die vier Tasten haben jeweils mindestens 44 × 44 sichtbare CSS-Pixel. Unterhalb des Platzbedarfs für die Ringbedienung öffnet eine Berührung ein größeres Eingabefenster. Statische Vorschauen und PDFs zeigen den Stand ohne Bedientasten.

Ein Druck löst einen unmittelbaren Schritt aus. Nach 420 ms beginnt die Wiederholung im Abstand von 140 ms. Pointer Capture, Loslassen, Abbruch des Gestus, Fokusverlust und Abbau der Bedienelemente begrenzen die Wiederholung. Tastaturaktivierung benutzt dieselben Zeitoperationen.

Für spätere Widgets gilt dieselbe Schnittstelle zwischen Layout und fachlichem Zustand. Eine Uhr könnte in einem breiten Rahmen zusätzlich das Datum zeigen. Eine einfache Arbeitsampel braucht für ein anderes Seitenverhältnis lediglich eine andere Anordnung ihrer vorhandenen Signale. Eigene Layouts sind sinnvoll, wenn der verfügbare Platz eine konkrete Aufgabe erleichtert. Sie erhalten denselben Widget-Typ und dieselbe Laufzeitinstanz.

## Speicherung, Medien und Ausgabe

Die Arbeitsbibliothek lebt in IndexedDB. Ein serialisierter Schreiber fasst während eines laufenden Schreibens eintreffende Änderungen zum jüngsten Stand zusammen. Eine zweite Browserinstanz erhält über die Web Locks API Lese-/Schreibschutz für den aktiven Editor. Electron verwendet zusätzlich eine Einzelinstanzsperre. Beim validierten Öffnen wird ein lokaler Sicherungsstand angelegt. Schlägt die Prüfung bei einem späteren Start fehl, kann dieser wiederhergestellt werden. Löschen eines Benutzerprofils entfernt auch seine lokalen Sicherungen. Transportable Projektdateien dienen der profilunabhängigen Sicherung.

PDF.js rastert ausgewählte Importseiten lokal mit einer langen Kante von bis zu 2560 Pixeln. Importierte Bilder bleiben Teil der Projektdatei. Native Texte und Formen werden aus der gemeinsamen Folienansicht über Chromiums Druckengine ausgegeben. Ein separates Drucklayout legt Seitengröße und Reihenfolge fest. Electron schreibt die PDF-Datei nach Auswahl des Ziels. Schriften, Worker, CMaps und Bilddecoder liegen im App-Paket.

PPTX-Import, externe Diagrammverbindungen und die mobile Fernbedienung haben eigene künftige Adapter am Dokument- beziehungsweise Befehlsmodell. Die Kameraerprobung liegt vollständig außerhalb des App-Builds.

Die langfristige HTML-Schnittstelle verwendet dieselbe Ebenensteuerung. Bibliotheksimport, Berechtigungen und Lebensdauer laufender Instanzen sind als eigenständige Dienste vorgesehen. [Integrationsplan und Abnahmekriterien](HTML-Anwendungen.md)
