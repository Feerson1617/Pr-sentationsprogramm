# Entwicklungsstand und nächste Phase

## In dieser Fassung nutzbar

| Bereich | Umfang |
| --- | --- |
| Lokale Bibliothek | Ordner und Unterordner, Anlegen, Öffnen, Umbenennen, Duplizieren und Verschieben. Präsentationen können gelöscht, Ordner unter Erhalt ihrer Inhalte aufgelöst werden. Vorschau, Suche, Favoriten, zuletzt geöffnete Projekte, portable Projektdateien und direkter PDF-Export. |
| Editor | Horizontaler Miniaturstreifen mit Auswahl, automatischem Nachführen, Drag-and-drop, Duplizieren und Löschen. Rechts eine einklappbare Leiste zum Einfügen und Gestalten. Hintergrundfarbe, grafischer Farbwähler und eingebettete Hintergrundbilder. 16:9 für neue Projekte und formatgetreue Darstellung importierter Dokumente. |
| Elemente | Direktes Verschieben und Skalieren, präzise Maße, Rotation, Deckkraft, Mehrfachauswahl mit Umschalt, Gruppieren, Duplizieren, internes Kopieren/Einfügen, Fixieren, Ausblenden, horizontales Ausrichten, gleichmäßiges Verteilen auf beiden Achsen, Rückgängig und Wiederholen. Vier gemeinsame Ebenenbefehle in Eigenschaften und Kontextmenü. |
| Text, Geometrie und Bilder | Direkt editierbarer Text mit Absätzen, Listen, gemischter Hervorhebung, acht Schriftfamilien, Größe, Stärke, Zeilenabstand, Hintergrund und Ausrichtung. Sechs Formtypen mit Farbe und Kontur. PNG, JPEG, WebP und SVG per Datei oder Drop. Einpassen, freies Skalieren und anpassbarer Ausschnitt im Rahmen. |
| Live-Präsentation | Vollbild, reduzierter Zugriff über Plus oder T, direkte Bearbeitung, spontane Ergänzungen einschließlich neuer Folien, echte Widget-Bedienung und separate Referentenansicht. Automatische Sitzungssicherung und die drei Abschlussentscheidungen. |
| Countdown | Ein Widget mit zentralem Fortschrittsring, automatischer breiter Bedienform, Minuten-/Sekundenschritten und Haltewiederholung. Start, Pause, Fortsetzen, Zurücksetzen, optionale akustische Meldung und folienübergreifender Betrieb. |
| PDF | Einzelne oder alle Seiten als Folien oder frei platzierbare Bildobjekte importieren. Statischer Export einer Auswahl oder des ganzen Projekts in Dokumentreihenfolge. Eigene Texte bleiben durchsuchbar. |
| Kameraerprobung | Separater Browserprototyp für Gerätewahl, Livebild, flüchtiges Standbild, Trennen und ausdrücklichen PNG-Export. |

Das Beispielprojekt „Licht und Schatten“ kombiniert lokal eingebettete Architekturillustration, Bildbetrachtung, geometrische Kontraste, eine zeitgesteuerte Arbeitsphase und einen Rückblick. Die Darstellung der Beispielarchitektur wurde für diese Präsentation generiert. Alle Nachweise im Sichtprüfungspaket stammen aus der laufenden Anwendung.

## Priorisierter Entwicklungsplan

1. **Hardwareabnahme und verlässliche Verteilung.** MacBook Air M1, externer Beamer, Smartboard, macOS-Vollbild, Skalierung, echte Mehrfingerbedienung und Signaltöne im Klassenraum prüfen. Große authentische Unterrichtssammlungen und Canva-PDFs messen. Anschließend Developer-ID-Signierung, Notarisierung und eine Wiederherstellungsprobe unter Speicherknappheit vorbereiten.
2. **Universelle HTML-Anwendungen.** Lokale Anwendungsbibliothek mit Einzeldatei-, Ordner- und ZIP-Import, Revisionen, Vorschau, Kategorien und Favoriten. Optional freigegebene Internetadressen. Zuerst Isolation und beliebige Ebenenpositionen mit echtem WebGL nachweisen, dann temporären Live-Start, persistente Instanzen, explizite Mikrofon-/Kamerafreigaben und statische PDF-Ersatzdarstellungen umsetzen. Savannenruhe, ein komplexes Three.js-Modell und eine einfache Lernanwendung sind verbindliche Laufzeitprüfungen. [Architektur und Abnahme](HTML-Anwendungen.md)
3. **Lokale Kamera und Fernbedienung.** Zuerst die Integrationskamera am Mac, dann freigegebene lokale QR-Kopplung von iPhone/iPad im Schulnetz. Gerätewechsel, Standbild, Zoom, Zuschnitt, Rotation und Anmerkungen am Empfänger. [Machbarkeit](Mobilgeraete.md)
4. **Tafel und Interaktion.** Stift, Textmarker, Radierer, Laserpointer, bewegliche Abdeckungen, Aufdecklösungen und schrittweise Einblendungen. Danach Karten, Zuordnungen, Lückentexte, Bildvergleich, persönliche Vorlagen und Unterrichtsstrukturen. Jede Erweiterung nutzt das gemeinsame Objektmodell.
5. **Weitere Darstellungen und Medien.** Tabellen, Diagramme, Koordinatensysteme, Zeitstrahlen, Mindmaps, Wirkungsgefüge, Flussdiagramme, mathematische Formeln und beschriftbare Abbildungen. Anker für Verbindungen an stabile Objekt-IDs binden. Video, Audio, GIF und geeignete Webinhalte um einen gemeinsamen lokalen Mediendienst erweitern.
6. **Unterrichtswerkzeuge und Austausch.** Uhr, Stoppuhr, Arbeitsampel, Sozialformen, Arbeitsphasen, Namensauswahl, Gruppengenerator, QR-Codes und Lautstärkemesser nach Bediennutzen priorisieren. Größenabhängige Widgetlayouts nach derselben Logik wie beim Countdown erproben. Spätere PDF-Schülerfassungen, Lösungen und Handouts sowie zwei getrennt zu validierende PPTX-Importziele für originalgetreue Darstellung und editierbare Inhalte.
