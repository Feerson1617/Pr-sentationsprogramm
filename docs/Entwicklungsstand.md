# Entwicklungsstand und nächste Phase

## In dieser Fassung nutzbar

| Bereich | Umfang |
| --- | --- |
| Lokale Bibliothek | Frei wählbarer Materialordner, externe Änderungen und Konfliktfassungen, lokale Sicherungsstände sowie Gesamtsicherung und Wiederherstellung. Ordner und Unterordner, Anlegen, Öffnen, Umbenennen, Duplizieren und Verschieben. Präsentationen können gelöscht, Ordner unter Erhalt ihrer Inhalte aufgelöst werden. Vorschau, Suche, Favoriten, zuletzt geöffnete Projekte, portable Projektdateien und direkter PDF-Export. |
| Editor | Projektübergreifende Folienkopie, Bildzwischenablage, kontextabhängige Formatübertragung und horizontaler Miniaturstreifen mit Mehrfachauswahl, automatischem Nachführen, Drag-and-drop, Duplizieren und Löschen. Rechts eine einklappbare Leiste zum Einfügen und Gestalten. Hintergrundfarbe, grafischer Farbwähler und eingebettete Hintergrundbilder. 16:9 für neue Projekte und formatgetreue Darstellung importierter Dokumente. |
| Elemente | Direktes Verschieben und Skalieren, präzise Maße, Rotation, Deckkraft, Mehrfachauswahl mit Umschalt, Gruppieren, Duplizieren, internes Kopieren/Einfügen, Fixieren, Ausblenden, horizontales Ausrichten, gleichmäßiges Verteilen auf beiden Achsen, Rückgängig und Wiederholen. Vier gemeinsame Ebenenbefehle in Eigenschaften und Kontextmenü. |
| Text, Geometrie und Bilder | Direkt editierbarer Text mit Absätzen, Listen, gemischter Hervorhebung, acht mitgelieferte Schriftfamilien, Größe, Stärke, Zeilenabstand, Hintergrund und Ausrichtung. Sechs Formtypen mit Farbe und Kontur. PNG, JPEG, WebP und SVG per Datei oder Drop. Einpassen, freies Skalieren und anpassbarer Ausschnitt im Rahmen. |
| Live-Präsentation | Vollbild, reduzierter Zugriff über Plus oder T, direkte Bearbeitung, spontane Ergänzungen einschließlich neuer Folien, echte Widget-Bedienung und separate Referentenansicht. Automatische Sitzungssicherung und die drei Abschlussentscheidungen. |
| Countdown | Ein Widget mit zentralem Fortschrittsring, automatischer breiter Bedienform, Minuten-/Sekundenschritten und Haltewiederholung. Start, Pause, Fortsetzen, Zurücksetzen, optionale akustische Meldung und folienübergreifender Betrieb. |
| PDF | PDF-Original mit Seitenreferenz und Vorschau. Import als Folien oder frei platzierbare Elemente. Native Vektorkomposition und dokumentierter Rasterersatz. Statischer Export einer Auswahl oder des ganzen Projekts in Dokumentreihenfolge. Eigene Texte bleiben durchsuchbar. |
| Anwendungsbibliothek | HTML, Ordner und ZIP importieren, versionieren, auf Folien verwenden, freigeben, als Unterrichtspaket übertragen und im PDF statisch darstellen. |
| Schul-iPad | Lokal geprüfter SCORM-1.2-Pilot mit einem SCO und derselben Live-Oberfläche. itslearning-Abnahme steht aus. |
| Kameraerprobung | Separater Browserprototyp für Gerätewahl, Livebild, flüchtiges Standbild, Trennen und ausdrücklichen PNG-Export. |

Das Beispielprojekt „Licht und Schatten“ kombiniert lokal eingebettete Architekturillustration, Bildbetrachtung, geometrische Kontraste, eine zeitgesteuerte Arbeitsphase und einen Rückblick. Die Darstellung der Beispielarchitektur wurde für diese Präsentation generiert. Alle Nachweise im Sichtprüfungspaket stammen aus der laufenden Anwendung.

## Priorisierter Entwicklungsplan

1. **Hardwareabnahme und verlässliche Verteilung.** MacBook Air M1, externer Beamer, Smartboard, macOS-Vollbild, Skalierung, echte Mehrfingerbedienung und Signaltöne im Klassenraum prüfen. Messung mit realen Lehr-PDFs auf Apple Silicon und in größeren Unterrichtssammlungen wiederholen. Zwei reale Macs mit iCloud-Platzhaltern, konkurrierenden Benutzern, unterbrochener Übertragung, geringer freier Speicherkapazität und Wiederherstellung abnehmen. Den ad-hoc signierten Start und die Gatekeeper-Erfahrung ohne bezahltes Entwicklerkonto dokumentieren. Eine spätere Developer-ID-Verteilung erfordert eine gesonderte Entscheidung.
2. **Speicherlast und Austausch.** Den bedarfsgesteuerten Katalog und binäre Anwendungsressourcen auf dem Zielgerät nachmessen. Weitere Schritte für klassische Bild- und PDF-Medien an Kosten im Langzeittest knüpfen.
3. **Universelle HTML-Anwendungen.** Anwendungspakete im Klassenraum mit Savannenruhe, realem Mikrofon und weiteren lokal gebauten Modellen erproben. Optionale Internetadressen und Freigaben separat evaluieren.
4. **Lokale Kamera und Fernbedienung.** Zuerst die Integrationskamera am Mac, dann freigegebene lokale QR-Kopplung von iPhone/iPad im Schulnetz. Gerätewechsel, Standbild, Zoom, Zuschnitt, Rotation und Anmerkungen am Empfänger. [Machbarkeit](Mobilgeraete.md)
5. **Tafel und Interaktion.** Stift, Textmarker, Radierer, Laserpointer, bewegliche Abdeckungen, Aufdecklösungen und schrittweise Einblendungen. Danach Karten, Zuordnungen, Lückentexte, Bildvergleich, persönliche Vorlagen und Unterrichtsstrukturen. Jede Erweiterung nutzt das gemeinsame Objektmodell.
6. **Weitere Darstellungen und Medien.** Tabellen, Diagramme, Koordinatensysteme, Zeitstrahlen, Mindmaps, Wirkungsgefüge, Flussdiagramme, mathematische Formeln und beschriftbare Abbildungen. Anker für Verbindungen an stabile Objekt-IDs binden. Video, Audio, GIF und geeignete Webinhalte um einen gemeinsamen lokalen Mediendienst erweitern.
7. **Unterrichtswerkzeuge und Austausch.** Uhr, Stoppuhr, Arbeitsampel, Sozialformen, Arbeitsphasen, Namensauswahl, Gruppengenerator, QR-Codes und Lautstärkemesser nach Bediennutzen priorisieren. Größenabhängige Widgetlayouts nach derselben Logik wie beim Countdown erproben. Spätere PDF-Schülerfassungen, Lösungen und Handouts sowie zwei getrennt zu validierende PPTX-Importziele für originalgetreue Darstellung und editierbare Inhalte.

8. **Interaktiver SCORM-Export aus der Materialbibliothek.** Eine auf dem Mac vorbereitete Präsentation als ein SCO in itslearning auf dem Schul-iPad ausführen. Die Entscheidung über die Ablösung des separaten Players fällt nach der Geräteabnahme. [Exportvertrag und Erprobung](SCORM.md)

## Prioritäten nach Runde 03

1. **Abnahme im Unterricht.** Apple-Silicon-Mac, synchronisierte Bibliotheksordner auf zwei Macs, Savannenruhe mit echtem Mikrofon, Smartboard und SCORM-ZIP im schulischen itslearning auf dem iPad prüfen. Die macOS-Anwendung bleibt das Hauptprodukt.
2. **Unterricht vorbereiten.** Bilder und Screenshots direkt aus der Systemzwischenablage übernehmen. Folien zwischen Präsentationen kopieren. Mehrere Folien gemeinsam auswählen und bearbeiten. Einen lokalen Ressourcencheck vor Unterrichtsbeginn anbieten.
3. **Gestaltung vereinheitlichen.** Präsentationsweite Gestaltungsvorgaben und das Übertragen eines Elementformats an den vorhandenen Eigenschaften verankern.
4. **Präsentieren.** Bildschirm vorübergehend ausblenden, gewöhnliche Präsentationsfernbedienungen unterstützen und einfache interne Folienlinks anbieten. Einblendreihenfolge und Aufdecklösungen als allgemeine Objekteigenschaften planen.
5. **Nach Geräteerprobung.** Freien SCORM-Export und Download einer Unterrichtsfassung ausbauen. Dokumentenkamera mit flüchtigem Standbild, digitale Tafel, fachliche Werkzeuge und PowerPoint-Import weiterführen. Uhr und Stoppuhr werden bei nachgewiesenem Unterrichtsbedarf priorisiert.
