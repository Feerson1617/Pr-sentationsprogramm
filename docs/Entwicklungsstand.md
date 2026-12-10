# Entwicklungsstand und nächste Phase

## Nachkorrektur 0.9.6.1

Die native Mac-App importiert HEIC und HEIF über den Bilddialog, die Dateiablage, die Zwischenablage und die persönliche Bildsammlung. Portable Präsentationen enthalten die konvertierten PNG-Bilder. Bei der Dokumentenkamera bleibt die Auswahl sichtbarer Videoeingänge verfügbar. Die Auflösungswünsche werden nach dem Start des gewählten Videoeingangs ausgehandelt.

## Stand 0.9.6

Basis ist der unabhängig geprüfte Stand `1e2aa964`. Auch vorhandene Präsentationen verwenden für markierte Texte und Formen sofort den verdeckten Startzustand. Beim bloßen Öffnen werden weder ältere Textgrößen noch Objektmaße neu berechnet. Beim Bearbeiten wächst Text mit seinem Rahmen. Die Unterrichtsvorbereitung erhält strukturierte Aufzählungen, Bildzuschnitt am Seitengriff, persönliche Bilder und Farben sowie magnetische Innenränder und gleiche Abstände. Diagrammtypen und Datenzuordnung bleiben unverändert.

Der native Gerätevergleich mit einer iPhone-Integrationskamera steht aus. [Manueller Ablauf](Kamera-Erprobung.md)


## Stand 0.9.5

Die Nachkorrektur auf Basis von `b86881d3` behebt 094-05. Auch ohne den ersten eingetragenen Zeitpunkt schlägt Folio Zeit als X und Temperatur als Messreihe vor. Die bestehende kompakte Zuordnung dient zur Bestätigung. Neue Zahlen in der Quelltabelle aktualisieren das Diagramm unmittelbar. Vollständige eindeutige Tabellen behalten den Zwei-Klick-Weg. Bereits gespeicherte Fachentscheidungen bleiben erhalten.

## Stand 0.9.4

Die Nachkorrektur auf Basis von `46c82bd1` behebt 093-06 und 093-07. In Vergleichen nach Gruppe, Probe oder Ort bleibt die Kennung auf der Kategorieachse. Zeit, Dauer und Strecke können dabei die Messreihe bilden. Bei echten Zeitreihen bestimmt die Zeitspalte weiterhin die numerischen X-Abstände. Der Vorschlag berücksichtigt die Werte, die Überschriften, die Einheiten und den gewählten Diagrammtyp gemeinsam.

Es gibt keine neuen Diagrammtypen, Werkzeuge oder Änderungen am Dateiformat. Vorhandene Diagramme behalten ihre gespeicherte Zuordnung. Der korrigierte Vorschlag greift bei der Neuanlage aus einer Tabelle. Eine ältere Zuordnung kann im Diagramm bewusst geändert werden.

## Stand 0.9.3

Die Nachkorrektur auf Basis von `6147c9b3` behebt die drei unabhängigen Sollabweichungen 092-08 bis 092-10. Klassenintervalle bleiben als Kategorien sichtbar. Bei der Tabellenzuordnung berücksichtigt Folio die Überschriften der Achse und der Messspalten auch dann, wenn noch keine gültigen Messwerte vorliegen. Fällt die ganze explizite Reihenauswahl weg, greift die normale Auswahl der verfügbaren Reihen derselben Einheit.

Die Vorbereitung einer Präsentation lässt sich auch bei bereits vollzogenem nativen Vollbildwechsel mit noch ausstehender Antwort abbrechen. Die korrigierte App gibt den Editor im normalen Fenster frei. Eine verspätete Antwort des abgebrochenen Versuchs kann einen neu gestarteten Vortrag nicht aus dem Vollbild holen. Die bestehenden Zeitlimits und Unterrichtswerkzeuge bleiben unverändert.

## Stand 0.9.2

Die Runde stabilisiert die vier vorhandenen Diagrammtypen und den Start der Präsentation. Ausgangsstand ist `19048aa8`. Eine gemeinsame Berechnung reserviert Platz für Messwerte, Titel, Achsen und Legende. Bei großen Datensätzen beginnt die Ansicht mit höchstens zwölf kompatiblen Reihen. Die Lehrkraft kann die Auswahl ändern. Das Diagramm nennt eine eingeschränkte Auswahl auch im PDF.

Vorbereitete, beschriftete Messspalten bleiben mit der Tabelle verbunden. Die automatische X-Achse erhält gemischte Kategorien. Bei einer mehrdeutigen ersten Zeile lässt Folio die Entscheidung über die Überschrift offen und zeigt die Datenzuordnung. In Live bleiben direkte Tabellenbearbeitung und Transformation verfügbar.

Auf dem M1 wurden zwölf Start-, Rückkehr- und Speicherzyklen mit 324 Testprojekten abgeschlossen. Ein ausbleibender Vollbildwechsel oder eine hängende Schriftinitialisierung blockiert den Editor nicht dauerhaft. Der einmalige Zeitablauf aus 0.9.1 ließ sich rückwirkend keiner Phase sicher zuordnen. Messungen, getrennte Fehlerfälle und Geräteprüfgrenzen stehen im [Prüfbericht](Pruefbericht.md).

## Stand 0.9.1

Die Stabilisierung baut auf `5e33308b` auf. Die vier vorhandenen Diagrammtypen nutzen dieselben Mindestmaße bei direkter Bedienung, Import und Folientransfer. Nachträgliche Zuordnung, erhaltene Überschriften und getrennte Auswahl verschiedener Einheiten sind im bestehenden Datenfeld verfügbar. Reale Nullwerte haben eine eigene Markierung. Das Öffnen und Schließen des Bildzuschnitts ohne Änderung lässt die Darstellung eines eingepassten Bildes unverändert.

Der nächste praktische Schritt ist die Unterrichtserprobung mit den tatsächlich verwendeten Projektoren und Endgeräten. [Prüfbericht](Pruefbericht.md) und [Soll-Ist-Matrix](Soll-Ist-Matrix.md) unterscheiden gemessene Ergebnisse von noch offenen Geräteprüfungen.

## Stand 0.9.0

Die lokale Runde begann auf dem unabhängig geprüften Entwicklungsstand `06c40658`. Es lag kein zusätzlicher lokaler oder veröffentlichter Stand zu 0.8.3 vor. Auf die Bedienkorrekturen und die Vereinfachung des Bildzuschnitts folgte ein nativer Prototyp mit einer Tabelle und einer verbundenen Linie. Erst nach der praktischen Prüfung wurden Säule, Balken, XY, Datenzuordnung, direkte Dateneingabe und Export vervollständigt.

Ein vollständiger Unterrichtsdurchlauf mit Messwerteingabe, zweistufiger Diagrammerstellung, Änderung der Quelltabelle, Typwechsel, Undo und gespeicherter Unterrichtskopie ist als Fensteraufnahme im Sichtprüfungspaket enthalten. Für die persönliche Erprobung stehen vier Diagrammtypen zur Verfügung. Spezialdiagramme und allgemeiner SCORM-Export bleiben spätere Themen.

## Stand 0.8.2

In Live haben Präsentationstasten außerhalb der Texteingabe Vorrang. Formbeschriftungen unterstützen vertikale Ausrichtung. Der Editor und die Unterrichtsbereitschaft zeigen, wo Text abgeschnitten wird oder eine Tabelle den Folienrand überschreitet. Die Lehrkraft entscheidet, ob sie den Rahmen oder die Schrift ändert. Das persönliche Profil und der feste Startort gelten weiter. Die Abnahme mit einer physischen Präsentationsfernbedienung sowie die Unterrichtserprobung am Touchgerät stehen aus.

## Stand der Runde 08.1

Die Tabellenkorrekturen, Formbeschriftungen, der gemeinsame Drehgriff und die reduzierte Eigenschaftenseitenleiste sind implementiert. Die nächsten praktischen Schritte sind die Unterrichtserprobung am Touchgerät, mit projizierter Folie und im schulischen LMS. Prüfumfang und Grenzen stehen im [Prüfbericht](Pruefbericht.md).


## In dieser Fassung nutzbar

| Bereich | Umfang |
| --- | --- |
| Direkte Tabellenbedienung | Innere Trennlinien ziehen, Randmarken und Pluszeichen, Mehrfachauswahl, gemeinsame Zellformatierung, direkte Eingabe und Zellnavigation. [Bedienung und Klickmessung](Bedienung.md) |
| Wiederverwendung | Persönliche Vorlagen speichern, suchen, kategorisieren, aktualisieren und projektübergreifend einfügen. Präsentationsvorgaben steuern neue Folien und Objekte. Interne Folienlinks öffnen im Live-Modus gezielt Hilfen oder Lösungen. |
| Lokale Bibliothek | Frei wählbarer Materialordner, externe Änderungen und Konfliktfassungen, lokale Sicherungsstände sowie Gesamtsicherung und Wiederherstellung. Ordner und Unterordner, Anlegen, Öffnen, Umbenennen, Duplizieren und Verschieben. Präsentationen können gelöscht, Ordner unter Erhalt ihrer Inhalte aufgelöst werden. Vorschau, Suche, Favoriten, zuletzt geöffnete Projekte, portable Projektdateien und direkter PDF-Export. |
| Editor | Projektübergreifende Folienkopie, Bildzwischenablage, kontextabhängige Formatübertragung und horizontaler Miniaturstreifen mit Mehrfachauswahl, automatischem Nachführen, Drag-and-drop, Duplizieren und Löschen. Rechts eine einklappbare Leiste zum Einfügen und Gestalten. Hintergrundfarbe, grafischer Farbwähler und eingebettete Hintergrundbilder. 16:9 für neue Projekte und formatgetreue Darstellung importierter Dokumente. |
| Elemente | Direktes Verschieben und Skalieren, präzise Maße, Rotation, Deckkraft, Mehrfachauswahl mit Umschalt, Gruppieren, Duplizieren, internes Kopieren/Einfügen, Fixieren, Ausblenden, horizontales Ausrichten, gleichmäßiges Verteilen auf beiden Achsen, Rückgängig und Wiederholen. Vier gemeinsame Ebenenbefehle in Eigenschaften und Kontextmenü. |
| Text, Geometrie und Bilder | Direkt editierbarer Text mit Absätzen, Listen, gemischter Hervorhebung, acht mitgelieferte Schriftfamilien, Größe, Stärke, Zeilenabstand, Hintergrund und Ausrichtung. Sechs Formtypen mit Farbe und Kontur. PNG, JPEG, WebP und SVG per Datei oder Drop. Einpassen, freies Skalieren und anpassbarer Ausschnitt im Rahmen. |
| Live-Präsentation | Vollbild, reduzierter Zugriff über Plus oder T, direkte Bearbeitung, spontane Ergänzungen einschließlich neuer Folien, echte Widget-Bedienung und separate Referentenansicht. Automatische Sitzungssicherung und die drei Abschlussentscheidungen. |
| Digitale Tafel | Stift und transparenter Marker als Vektorobjekte, Strichradierer und flüchtiger Laser auf Medien, PDF-Seiten und Anwendungen. Abdeckungen frei verschieben, Einblendschritte vor- und zurückschalten, Bildschirm mit B abdunkeln. |
| Dateiablage und Gruppen | Zielgenaue Mehrfachablage, portable Ressourcen und ein Rückgängig-Schritt. Auswahlrahmen, projektübergreifende Objektkopie, gemeinsamer Rahmen mit vier Eck- und vier Seitengriffen, magnetische Kanten, Mittellinien und gleiche Abstände. |
| Lokale Medien | Eigene Audio- und Videodateien über Medien oder Dateiablage einfügen. Binäre Ressourcen, statische PDF-Ersatzdarstellung und Wiedergabe auf Wunsch. |
| Tabellen und Verbindungen | Direkt bearbeitbare Zellen mit TSV-Import, anpassbare Zeilen und Spalten sowie gerade und rechtwinklige Pfeile mit lokalen Ankern. |
| Countdown | Ein Widget mit zentralem Fortschrittsring, automatischer breiter Bedienform, Minuten-/Sekundenschritten und Haltewiederholung. Start, Pause, Fortsetzen, Zurücksetzen, optionale akustische Meldung und folienübergreifender Betrieb. |
| PDF | PDF-Original mit Seitenreferenz und Vorschau. Import als Folien oder frei platzierbare Elemente. Native Vektorkomposition und dokumentierter Rasterersatz. Statischer Export einer Auswahl oder des ganzen Projekts in Dokumentreihenfolge. Eigene Texte bleiben durchsuchbar. |
| Anwendungsbibliothek | HTML, Ordner und ZIP importieren, versionieren, auf Folien verwenden, freigeben, als Unterrichtspaket übertragen und im PDF statisch darstellen. |
| Schul-iPad | Lokal geprüfter SCORM-1.2-Pilot mit einem SCO und derselben Live-Oberfläche. itslearning-Abnahme steht aus. |
| Kameraerprobung | Integriertes Kameraobjekt mit Gerätewahl, flüchtigem Standbild, Drehung, Ausschnitt und ausdrücklicher Bildübernahme. Separater Prototyp für lokale HTTPS-Kopplung und WebRTC. |

Das Beispielprojekt „Licht und Schatten“ kombiniert lokal eingebettete Architekturillustration, Bildbetrachtung, geometrische Kontraste, eine zeitgesteuerte Arbeitsphase und einen Rückblick. Die Darstellung der Beispielarchitektur wurde für diese Präsentation generiert. Alle Nachweise im Sichtprüfungspaket stammen aus der laufenden Anwendung.

## Priorisierter Entwicklungsplan

Für jede weitere Runde gelten die kurze Bedienung am Objekt und die stabile lokale Bereitstellung mit Desktop-Alias. Bestehende Gesten und Tastaturwege zuerst praktisch gegenprüfen.

1. **Hardwareabnahme und verlässliche Verteilung.** MacBook Air M1, externer Beamer, Smartboard, macOS-Vollbild, Skalierung, echte Mehrfingerbedienung und Signaltöne im Klassenraum prüfen. Messung mit realen Lehr-PDFs auf Apple Silicon und in größeren Unterrichtssammlungen wiederholen. Zwei reale Macs mit iCloud-Platzhaltern, konkurrierenden Benutzern, unterbrochener Übertragung, geringer freier Speicherkapazität und Wiederherstellung abnehmen. Den ad-hoc signierten Start und die Gatekeeper-Erfahrung ohne bezahltes Entwicklerkonto dokumentieren. Eine spätere Developer-ID-Verteilung erfordert eine gesonderte Entscheidung.
2. **Speicherlast und Austausch.** Den bedarfsgesteuerten Katalog und binäre Anwendungsressourcen auf dem Zielgerät nachmessen. Weitere Schritte für klassische Bild- und PDF-Medien an Kosten im Langzeittest knüpfen.
3. **Universelle HTML-Anwendungen.** Anwendungspakete im Klassenraum mit Savannenruhe, realem Mikrofon und weiteren lokal gebauten Modellen erproben. Optionale Internetadressen und Freigaben separat evaluieren.
4. **Lokale Kamera und Fernbedienung.** Zuerst die Integrationskamera am Mac, dann freigegebene lokale QR-Kopplung von iPhone/iPad im Schulnetz. Gerätewechsel, Standbild, Zoom, Zuschnitt, Rotation und Anmerkungen am Empfänger. [Machbarkeit](Mobilgeraete.md)
5. **Tafel und Interaktion.** Schreibgefühl und Treffgenauigkeit auf dem Smartboard prüfen. Danach Karten, Zuordnungen, Lückentexte, Bildvergleich und weitere Unterrichtsstrukturen. Jede Erweiterung nutzt das gemeinsame Objektmodell.
6. **Weitere Darstellungen und Medien.** Tabellen, gebundene Pfeile und lokale Audio-/Videoelemente sind in Runde 07 umgesetzt. Im Unterricht zunächst erproben, welche Lücken bei Diagrammen, Koordinatensystemen, Zeitstrahlen, Formeln, GIF und eingebetteten Webinhalten bestehen. Für Mindmaps, Wirkungsgefüge und beschriftete Abbildungen die vorhandenen Grundelemente verwenden.

7. **Unterrichtswerkzeuge und Austausch.** Uhr, Stoppuhr, Arbeitsampel, Sozialformen, Arbeitsphasen, Namensauswahl, Gruppengenerator, QR-Codes und Lautstärkemesser nach Bediennutzen priorisieren. Größenabhängige Widgetlayouts nach derselben Logik wie beim Countdown erproben. Spätere PDF-Schülerfassungen, Lösungen und Handouts sowie zwei getrennt zu validierende PPTX-Importziele für originalgetreue Darstellung und editierbare Inhalte.

8. **Interaktiver SCORM-Export aus der Materialbibliothek.** Eine auf dem Mac vorbereitete Präsentation als ein SCO in itslearning auf dem Schul-iPad ausführen. Die Entscheidung über die Ablösung des separaten Players fällt nach der Geräteabnahme. [Exportvertrag und Erprobung](SCORM.md)

## Offene Anforderungen aus den Nachträgen

Runde 08 ergänzt persönliche Vorlagen, Präsentationsvorgaben und interne Folienlinks. Als Nächstes folgt die unabhängige grafische Gegenprüfung dieser Arbeitsabläufe durch die Lehrkraft. Ein realer Excel-Kopiervorgang und die Bedienung am Schul-iPad bleiben eigene Abnahmepunkte. Weitere Codecs nach tatsächlicher Erprobung auf Mac und iPad freigeben. Der allgemeine SCORM-Export und der portable Download einer Unterrichtsfassung folgen nach Erprobung des Piloten auf einem Schul-iPad.
