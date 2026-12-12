# Interaktiver SCORM-Export für itslearning

## Produktentscheidung

Die native macOS-Anwendung bleibt das Hauptprodukt. Die Lehrkraft wählt künftig in der Materialbibliothek neben PDF und Projektdatei den Export „Interaktive Präsentation (SCORM)“. Sie lädt das ZIP selbst in ihren itslearning-Kurs und öffnet es im Kurs auf dem Schul-iPad. Dafür genügen ihr bestehender Schulzugang und die in Folio mitgelieferten Ressourcen. Persönliche Unterrichtsmaterialien bleiben bis zum ausdrücklich veranlassten Upload lokal. Der Export ist ein verbindliches Entwicklungsziel nach der laufenden Fehlerkorrektur.

## Paket und Laufzeit

Ausgangspunkt ist SCORM 1.2. Das ZIP enthält im Wurzelverzeichnis ein gültiges `imsmanifest.xml`, eine Organisation mit einem SCO für die gesamte Präsentation, den relativen Startpfad und alle benötigten Dateien. Ein Export aus einem frischen Verzeichnis muss Medien, lokale Schriftarten, Worker, WASM, relative Unterverzeichnisse und kompatible Ressourcen importierter HTML-Anwendungen vollständig auflösen. Externe kostenpflichtige Dienste und zusätzliche Benutzerkonten entfallen.

Der Startpunkt lädt die vorhandenen Komponenten und denselben Sitzungszustand der einheitlichen Live-Präsentation. Die Touchbedienung, der spontane Werkzeugzugriff, Timer und folienübergreifende Instanzen bleiben erhalten, soweit die Laufzeit sie unterstützt. Native Funktionen laufen hinter Adaptern. Vor dem Export und beim Start zeigt Folio konkrete Einschränkungen pro betroffenem Element und bei Bedarf dessen gewählte Ersatzdarstellung. Eine blockierte Kamera darf beispielsweise die übrige Unterrichtspräsentation weiterlaufen lassen.

Der LMS-Adapter kapselt den SCORM-Lebenszyklus (Initialisieren und Beenden). Standardmäßig bleibt die Unterrichtsfassung im Arbeitsspeicher. Folio übermittelt weder Bewertungen noch Antworten oder Live-Inhalte als LMS-Fortschritt. Das LMS kann den Aufruf gemäß seinen eigenen Regeln protokollieren. Als spätere, bewusste Abschlussoption ist der Download einer portablen `.folio`-Unterrichtsfassung vorgesehen. Ein erneuter Start verwendet standardmäßig den exportierten Ausgangsstand.

## Pilot in der Schule

| Auf einem verwalteten Schul-iPad im schulischen itslearning-Kurs prüfen | Abnahmekriterium |
| --- | --- |
| ZIP am Mac exportieren, unverändert hochladen, als Lehrkraft starten und erneut öffnen | Ein SCO startet alle Folien über den tatsächlichen Player. Netzprotokoll und Darstellung bestätigen vollständige lokale Paketressourcen und den vereinbarten Datenschutz. |
| Live-Plus, Touch, Drehung, Präsentationsfläche und Bildschirmprojektion | Werkzeugzugriff, Bedienflächen und Navigation sind im Unterricht nutzbar. Vollbild nach Berührung sowie eine flächenfüllende Ersatzansicht im Player bei gesperrtem Vollbild prüfen. |
| Countdown starten, Werkzeuge ausblenden, Folie wechseln, iPad kurz sperren | Gemessene Restzeit stimmt nach Rückkehr. Laufende Instanzen behalten ihren Zustand beim Folienwechsel. |
| Einfaches lokales Lernspiel, komplexes Three.js-Modell mit WebGL und lokalen Texturen, Savannenruhe | Tatsächliche Interaktion, Rendering, Ressourcenpfade, Ebenen und Fortbestand der Simulation im verschachtelten Frame prüfen. |
| Mikrofon und Kamera im LMS-Frame | Mit Zustimmung, Ablehnung und Widerruf prüfen. HTTPS, Frame-Sandbox, Permissions Policy, MDM und WebKit-Version festhalten. Der Player respektiert geräte- und schulseitige Sperren. |
| Live-Änderung, Beenden und Neustart; später expliziter Download | Original bleibt erhalten. Bei implementiertem Download Datei über die iPad-Dateien-App sichern und am Mac erneut öffnen. |

Je Versuch iPad-Modell, iPadOS, Verwaltungsprofil, itslearning-Startart, effektive Frame-Berechtigungen, Ergebnis und Unterrichtsauswirkung protokollieren. Erst nach einem erfolgreichen vollständigen Unterrichtsdurchlauf in dieser Umgebung und der Bewertung aller Einschränkungen kann SCORM den separaten iPad-Player ablösen. Diese Geräteabnahme steht aus.

## Lieferbarer Pilot ab Runde 03

`python3 scripts/scorm-pilot.py ZIELORDNER` verpackt den produktiven Vite-Build. Das Archiv enthält das Manifest im Stammverzeichnis, genau ein SCO und sechs zusammenhängende Folien einschließlich der interaktiven Kontrastaufgabe und des visuellen Countdowns. Die Lehrkraft lädt dieses ZIP unverändert in itslearning hoch, öffnet den Kurs am Schul-iPad und startet die Präsentation im SCORM-Player. Das beiliegende `COMMIT.txt` ordnet Rückmeldungen der getesteten Fassung zu.

Der Pilot verwendet die bestehenden Live-Komponenten. Einblendbare Werkzeuge erlauben spontane Texte, Größenänderung und gemeinsame Ebenensteuerung. Der integrierte Unterrichtscode läuft in einem Frame mit opakem Ursprung. Die Startseite schreibt keine Bibliothek oder Live-Änderungen in IndexedDB. Der SCORM-1.2-Adapter sucht die LMS-API in Elternfenstern bzw. beim öffnenden Fenster. Er initialisiert die Sitzung und beendet sie beim endgültigen Verlassen. Ein lokaler Testadapter zeichnet sämtliche Aufrufe auf. Die Tests prüfen außerdem die Paketstruktur, alle referenzierten Dateien, Touch-Eingaben, die eingebettete Aufgabe und das Ausbleiben externer Anfragen.

Die schulische Erprobung muss WebKit, Audioaktivierung durch Berührung, Vollbildfreigabe des LMS-Frames, Rotation, Unterframes, komplexes WebGL, getrennte Kamera-/Mikrofonrechte und Dateidownloads beurteilen. Im Pilot sind lokale HTML-Ressourcen auf die mitgelieferte Kontrastaufgabe beschränkt. Der freie Materialexport, weitere kompatible Anwendungen und der freiwillige Download einer Unterrichtsfassung folgen nach dieser Erprobung.

## Tafelwerkzeuge im Pilot

Tafel, Abdeckungen, Einblendreihenfolge und Verdunklung verwenden dieselben Browserkomponenten wie der Desktop. Der Pilottest bedient per Touch eine Zeichenfläche und die Kontrastaufgabe und prüft den Erhalt der Aufgabeninstanz beim Abdunkeln. Änderungen in der Pilotsitzung sind flüchtig. Native Datei- und Geräteadapter bleiben vom SCO getrennt. Der allgemeine Export aus der Materialbibliothek und die reale Prüfung in itslearning auf dem Schul-iPad stehen aus.

Der Pilot der Runde 06 verwendet den gemeinsamen Transformationsrahmen. In der SCO-Ansicht erhält ein Kameraobjekt einen statischen Platzhalter. Bereits übernommene Bilder verwenden den normalen Bildrenderer. Die Kamera- und Mikrofonfreigaben im itslearning-Frame gehören zur ausstehenden Geräteprüfung.

## Runde 07

Auf der letzten Pilotfolie liegen ein kurzes synthetisches H.264-Video, ein WAV-Ton, eine beschreibbare Tabelle und ein gebundener Pfeil. Die Dateien stehen im ZIP unter lokalen relativen Pfaden und im Manifest. Die Lehrkraft aktiviert den Player durch Antippen. Auf dem Schul-iPad insbesondere Dekodierung, Lautstärkeregelung durch WebKit, Berührungsziele und Ladezeit im echten itslearning-Player prüfen. Der Pilot belegt keinen allgemeinen SCORM-Export beliebiger Präsentationen.

## Folienlinks in Runde 08

Das verlinkte Objekt auf der ersten Pilotfolie öffnet über das Kettensymbol die Kontrastaufgabe. Der Test löst den Sprung per Touch in einem lokalen LMS-Rahmen aus und bedient anschließend die HTML-Anwendung. Das Paket bleibt ein einzelner SCORM-1.2-Pilot. Allgemeiner Export und itslearning auf dem Schul-iPad sind offen.

Der Pilot für 0.8.1 enthält eine beschriftete Verbindung und eine antippbare Formabdeckung. Beide verwenden den regulären Live-Renderer. Die Aufdeckung schreibt keine LMS-Daten.

## 0.8.2

Der Pilot benutzt dieselbe Tastenzuordnung wie die Mac-App. Im lokalen LMS-Testfenster wurden B, Punkt und T bei ausgewählter oder zuvor bearbeiteter Pfeilbeschriftung bedient. Der Text blieb erhalten. Doppelklick öffnete die direkte Eingabe. In der sauberen SCO-Ansicht waren die Editorhinweise ausgeblendet.

## Diagramme im Piloten 0.9

Der Pilot enthält ein lokales XY-Diagramm mit drei Messpunkten. Der Laufzeittest lädt das SCO in einen lokalen LMS-Rahmen und prüft die drei SVG-Punkte ohne Verbindungslinie. Alle benötigten Ressourcen liegen im Paket. Der Schulversuch im echten LMS bleibt offen.
