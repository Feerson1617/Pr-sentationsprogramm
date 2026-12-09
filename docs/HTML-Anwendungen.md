# Universelle HTML-Anwendungsintegration

Diese Schnittstelle gehört verbindlich zum langfristigen Projektumfang. Die aktuelle Entwicklungsrunde liefert das gemeinsame Ebenenmodell und den Live-Zugang zum Einfügen. Die folgenden Punkte definieren den künftigen Import-, Laufzeit- und Abnahmevertrag.

## Bibliothek und Transport

Die persönliche Anwendungsbibliothek verwaltet eine einzelne HTML-Datei, einen vollständigen Projektordner oder ein ZIP als lokale Anwendung. Optional kann die Lehrkraft eine geeignete Internetadresse als ausdrücklich online benötigte Anwendung aufnehmen. Jeder Eintrag besitzt eine stabile ID, einen benennbaren Titel, einen wählbaren Einstiegspunkt, ein Vorschaubild, freie Kategorien, Favoritenstatus und versionierte Ressourcen. Nach dem Import reichen die lokalen Kopien von JavaScript, CSS, Three.js-Modulen, WebGL-Assets, Bildern, Audio, Video, Schriften und sonstigen Abhängigkeiten für die Ausführung. Fehlende Ressourcen werden angezeigt. Eine Anwendung benötigt keinen eigenen Adapter im Folio-Quellcode.

Import erfolgt in einem temporären Verzeichnis und wird nach erfolgreicher Prüfung atomar veröffentlicht. Archivpfade müssen nach der Normalisierung innerhalb dieses Verzeichnisses bleiben. Absolute Pfade, Verzeichnisdurchstiege, Gerätenamen sowie Links auf fremde Speicherorte werden abgewiesen. Entpacken und Hashen erfolgen stückweise mit Prüfung des tatsächlich verfügbaren Speicherplatzes, Abbruchmöglichkeit und Rücknahme unvollständiger Importe. Ein pauschaler Grenzwert für die Projektgröße entfällt. Ressourcendruck, freier Speicher und entpacktes Volumen sind die Entscheidungsgrundlagen.

Aktualisieren erzeugt eine neue Revision. Bereits verwendete Revisionen bleiben für bestehende Unterrichtsprojekte auflösbar. Beim Löschen zeigt die Bibliothek betroffene Verwendungen an. Ein transportables Projektpaket enthält Manifest und benötigte Revisionen dedupliziert. Große Anwendungsbundles gehören in einen lokalen dateibasierten Ressourcenspeicher mit Streaming-Import und -Export. Der Projektleser für Version 1 und seine eingebetteten Bilddaten muss erhalten bleiben.

## Einbettung und Ebenen

Das kleine Plus in der Live-Präsentation öffnet die Einfügewerkzeuge. Später wird dort die persönliche Anwendungsbibliothek angeboten. Ein Start aus ihr erzeugt ein Objekt mit Bibliotheks- und Revisionsreferenz in der laufenden Sitzung, auf Wunsch nur temporär. Folio bleibt Eigentümer des Vollbildfensters. Temporäre Starts gehören auch bei „Änderungen übernehmen“ erst nach einer ausdrücklichen Übernahme zum gespeicherten Projekt.

Als erster technischer Versuch dient ein sandboxed, cross-origin Frame innerhalb derselben komponierten DOM-Fläche wie die übrigen Objekte. Der gemeinsame Objekt-Wrapper bestimmt Position, Größe, Drehung, Fixierung, Sichtbarkeit und alle vier Ebenenbefehle. Das Dokument kann den Inhalt proportional skalieren oder den Frame auf die tatsächliche Elementgröße reflowen lassen. Griffe und Verwaltung sitzen am Rand. Die Innenfläche empfängt Zeiger, Touch und Tastatur direkt. Maximieren reserviert vorübergehend die Präsentationsfläche und merkt sich die vorherige Geometrie und Ebenenposition. Wiederherstellen setzt sie exakt zurück.

Ein separater Test muss zeigen, dass Text, Form oder Zeichnung auch ein animiertes WebGL-Canvas teilweise verdecken und Eingaben in den sichtbaren und verdeckten Bereichen richtig zugestellt werden. Native Kindfenster oder WebContentsViews eignen sich nur, wenn diese Durchmischung nachgewiesen ist. Eine stets über dem Dokument liegende Browserfläche erfüllt den Vertrag nicht. PDF, Miniaturen und Referentenansicht verwenden eine statische Vorschau oder eine bewusst gewählte Alternative. Ein statischer Renderer darf keine zweite Simulation oder Kameraaufnahme starten.

## Lebensdauer und Isolation

Ein Sitzungsdienst hält Instanzen nach stabiler ID. Ein- und Ausblenden der Werkzeuge, Neuskalieren, Maximieren und Zurücksetzen der Geometrie dürfen den Frame nicht neu navigieren. Eine foliengebundene Anwendung hat einen Folienbesitzer. Eine folienübergreifende Anwendung behält denselben eingehängten Frame über Folienwechsel hinweg. Die Schichtposition kann pro Folie verschieden sein. Beim vorübergehenden Verbergen bleibt die Instanz nach vereinbarter Pausenstrategie erhalten. Insbesondere muss Savannenruhe eine ausdrücklich freigegebene Mikrofonmessung und seine Simulation fortführen. Nur ein bewusster Neustart ersetzt die Instanz. Beim Schließen werden Frames, Medien-Tracks, Worker, WebGL-Ressourcen, Berechtigungsbindungen und temporäre Daten freigegeben.

Jede Anwendung benötigt eine eigene Herkunft und getrennte, anwendungsbezogene Speicherung. Importierter Code erhält weder Node-Integration noch Folios Preload-Brücke, Dateisystem-API, Bibliothekszugriff oder IPC-Befehle des Hosts. Ein lokaler Ressourcenhandler erlaubt ausschließlich registrierte Dateien der eigenen Revision. Die durch Electron und Chromium tatsächlich erzielbare Trennung von App-Ursprüngen und Speicherpartitionen ist Teil des Einbettungsprototyps. Nie mehrere fremde Anwendungen auf dem privilegierten Editor-Ursprung laden.

Ausgehende Verbindungen werden standardmäßig beschränkt. Anwendungsbezogene Freigaben müssen auch Umleitungen, Subressourcen, Worker, WebSockets und geeignete Browser-APIs erfassen. Externe Adressen benötigen eine bewusste Online-Entscheidung. Navigation aus der Fläche, Pop-ups, Downloads und privilegierte Protokolle bedürfen einer eigenen Regel. Kamera und Mikrofon erfordern eine konkrete Freigabe der Lehrkraft für Anwendung, Gerät und Sitzung, mit sichtbarem Status, Widerruf und Track-Stopp. Fehlende Freigaben führen zu einer verständlichen Rückmeldung.

## Verbindliche Abnahme der späteren Implementierung

1. **Savannenruhe** mit ausdrücklich freigegebenem Mikrofon starten. Messwerte und Simulationsstand über Folienwechsel, Werkzeugwechsel, Verbergen und Maximieren verfolgen. Freigabe widerrufen und Ressourcenfreigabe nach dem Schließen prüfen.
2. **Komplexes Three.js-Modell** einschließlich lokaler Module, Texturen und Modelle offline laden. Interaktion, echte wechselseitige Überdeckung, Trefferprüfung, Resize, Bildrate, GPU-Speicher und Freigabe beim Schließen messen.
3. **Einfache HTML-Lernanwendung** aus Einzeldatei, Ordner und ZIP importieren. Aktualisieren, per Projektpaket auf ein zweites Profil übertragen und anwenderspezifische Datenisolation prüfen.
4. Bei mehreren gleichzeitig laufenden Instanzen CPU, RAM, GPU und Responsivität auf dem M1 messen. Speicherknappheit und abgebrochenen Import erproben. Temporäre Starts, alle drei Sitzungsabschlüsse, statischen PDF-Ersatz, Projektwiederherstellung und bewusst ausgelösten Neustart prüfen.

Aquarium, Sinneslabor, MysteryBoard und Afrika 2040 sind weitere Anwendungsfälle derselben Schnittstelle. Für diese Entwicklungsrunde wird keine Kompatibilitätsaussage über eines dieser Projekte getroffen.

Für jeden Integrationstest zusätzlich die Portabilität der lokalen Ressourcen, den Betrieb in einem verschachtelten LMS-Frame und die tatsächlich gewährten Fähigkeiten dokumentieren. Eine Anwendung kann im nativen Folio und im schulischen SCORM-Player unterschiedliche Freigaben erhalten. [SCORM-Pilot](SCORM.md)
