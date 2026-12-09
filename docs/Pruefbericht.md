# Prüfbericht zur Entwicklungsfassung

## Nutzbare Folienfläche

Gemessen wurde die tatsächlich gezeichnete Folie über ihr DOM-Rechteck, jeweils mit demselben Beispielprojekt, Chromium und automatischer Einpassung. Die Vergleichsbasis ist der Commit `3f6bd40` mit linkem Folienstreifen, Titelbereich und schwebender Werkzeugleiste. Die Kennung der geprüften Lieferfassung steht in `COMMIT.txt` beider ZIP-Pakete.

| Fenster in CSS-Pixeln | Folie vorher | Folie überarbeitet | Gewinn an Fläche |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 901 × 507 | 1186 × 667 | 73 % |
| 1280 × 800 | 801 × 451 | 1030 × 579 | 65 % |
| 1024 × 768 | 824 × 464 | 998 × 561 | 47 % |
| 820 × 620 | 613 × 345 | 800 × 450 | 70 % |

Die Zuwächse sind aus ungerundeten Flächen berechnet. Bei den beiden großen Fenstern war die rechte Leiste in beiden Fassungen geöffnet. Die beiden kleineren Fenster wurden jeweils mit der voreingestellten eingeklappten rechten Leiste geprüft. Die Zeichnung bleibt proportional. Bei 1440 × 900 waren der untere Folienstreifen 76 Pixel hoch und die rechte Seitenleiste 218 Pixel breit. Beim Einklappen und Wiederöffnen kehrte die Folie auf ihre vorherigen Maße zurück.

Die vier Vorher-/Nachher-Paare sind echte Laufzeitaufnahmen. Die beiden größeren Fenster repräsentieren typische logische Arbeitsgrößen eines 13-Zoll-Notebooks. Display-Skalierung und Touch-Präzision am physischen Gerät stehen zur Abnahme aus.

## Durchgeführte Prüfungen

| Prüfung | Beobachtung |
| --- | --- |
| Build und Kernmodell | TypeScript und Vite erfolgreich. 13 Modelltests bestanden. Geprüft wurden Sitzungstrennung, drei Abschlussentscheidungen, Zeitkorrekturen und Ablauf bei null, Gruppenidentitäten, Ebenenschritte, folienübergreifende Widgets, Ordner und PDF-Seitenwahl. |
| Editor und Bibliothek | Echte Chromium-Bedienung für Textformatierung, Fixieren, Gruppen, Duplikat, Undo/Redo, Projektdatei-Rundlauf mit Bilddaten, abgewiesene Fremdversion, Ordner, Suche, Favoriten und erneutes Öffnen. |
| Layout und Ebenen | Ziehen von Miniaturen, Duplizieren und Löschen im Kontextmenü, automatisches Scrollen bei 26 Folien, Ein-/Ausklappen, vertikales Scrollen der Eigenschaften, Hintergrundbild und Farbauswahl. Alle vier Ebenenaktionen am Element geprüft. Auswahlwechsel hielt die Foliengröße stabil. |
| Live und Countdown | Spontane Folie und Text, Werkzeugwechsel, Start und Resize während des Laufens, Rückkehr zur runden Ansicht, Wiederaufweiten, direkte Minuten-/Sekundenanpassung und Haltewiederholung mit simulierten Touch-Ereignissen. Die Endzeit blieb bei Folienwechsel und Neuladen erhalten. Nach Loslassen blieb die Zeitkorrektur stehen. Die vier Tasten wurden in ihrer tatsächlichen Bildschirmgröße gemessen. |
| PDF | Bibliotheksexport mit fünf Seiten, Seiten 1 und 3 erneut als Folien importiert und mit Text überlagert. Ein nativer Electron-Export der Auswahl 2 und 4 ergab zwei 16:9-Seiten mit der erwarteten Reihenfolge und extrahierbarem Text. Zusätzlich zwei 4:3-Seiten exportiert und gerastert. Die Pixel in der Überlappungszone hatten auf Seite 1 die erwartete rote und auf Seite 2 die erwartete blaue Farbe. |
| Desktop und zweites Fenster | Das gepackte `app.asar` lief mit der Linux-Ausgabe derselben Electron-Version. Lokales App-Protokoll, Beispielmedien, nativer PDF-Pfad, Fensteröffnung und synchrone Navigation über die Referentenansicht erfolgreich. Der Test setzte das Ziel des Dateidialogs automatisch. |
| Offline und Leistung | Präsentation im Browser bei abgeschaltetem Netzwerk fortgesetzt und eingebettete Bilder decodiert. Lokale Stichprobe mit 50 Folien und 16 geprüften Wechseln. Messbedingungen und Zeiten stehen in `Performance.txt`. |
| Kameraprototyp | Mit synthetischer Chromium-Videoquelle Kamera geöffnet, Frame eingefroren und alle Tracks getrennt. Das Standbild blieb pixelgleich. |
| Apple-Silicon-Paket | Offizielles Electron-Archiv gegen die Prüfsumme der installierten Electron-Version geprüft, ARM64-Bundle gebaut und ad hoc signiert. Bei 15 Mach-O-Dateien stimmten die Hashes aller 53.237 signierten Code-Seiten. Hauptprogramm, Info.plist, Ressourcenverzeichnis und versiegeltes Anwendungsarchiv wurden geprüft. |

## Nachweise im Sichtprüfungspaket

- `Vorher-*.png`, `Nachher-*.png` und die zugehörigen JSON-Dateien enthalten die unteren und oberen Vergleichswerte.
- `Editor-und-Ebenen.webm` zeigt die neue Bedienfläche und das Anordnen. `Live-Countdown.webm` zeigt den Layoutwechsel und die Zeitbedienung. `Unterrichtsfassung.webm` zeigt das Speichern als eigene Fassung.
- Die nummerierten Screenshots zeigen Editor, Bibliothek, Live-Ansicht, breiten Countdown, kleines Fenster, Referentenansicht, Ebenensteuerung und dunkle Systemdarstellung.
- `Beispiel-Licht-und-Schatten.pdf`, `Desktop-Auswahl.pdf` und `Ebenen-4zu3.pdf` sind Ausgaben der laufenden Anwendung. Die Textprotokolle dokumentieren die jeweiligen Prüfläufe.

## Bekannte Grenzen und reale Abnahme

Die Cloud-Maschine läuft unter Linux x86-64. Der Start des ARM64-Bundles auf macOS, Gatekeeper, physischer Beamer, Zwei-Monitor-Vollbild, akustisches Signal im Klassenraum, macOS-Ruhezustand und echte Smartboard-Haltegesten benötigen einen Gerätetest. Die App hat eine Ad-hoc-Signatur. Eine Developer-ID-Signatur und Notarisierung für die allgemeine Weitergabe stehen aus. Der Linux-Cross-Build unterstützt den macOS-spezifischen zusätzlichen ASAR-Integritätsdigest im Framework nicht. Das allgemeine CMS-Prüfkommando von rcodesign meldete für die Ad-hoc-Signatur einen fehlenden CMS-Inhalt. Die oben beschriebenen SHA-256-Prüfungen wurden separat durchgeführt.

Der Sitzungs-Wiederanlauf wurde mit Neuladen getestet. Ein plötzlicher Stromverlust mitten im Schreibvorgang und die Wiederherstellung einer beschädigten realen Bibliothek wurden nicht nachgestellt. Timer verwenden absolute Wanduhrzeit. Eine manuelle Änderung der Systemzeit während des Unterrichts kann die Restzeit verändern.

Importierte PDF-Seiten sind eingebettete Rasterbilder. Editierbarer Text und Vektoren bleiben bei nativ in Folio erstellten Inhalten erhalten. Sehr große, verschlüsselte oder ungewöhnlich komplexe Fremd-PDFs sowie ein reales Canva-Exportkorpus wurden in dieser Runde nicht qualifiziert. Sechs der acht angebotenen Schriftfamilien setzen lokale Systemschriften voraus.

Die HTML-Anwendungsbibliothek, laufende WebGL-Anwendungen und Mikrofonmessung in Savannenruhe sind für eine spätere Entwicklungsrunde spezifiziert. Reale Laufzeittests für diese Integration stehen noch aus. Auch die Netzwerkkopplung von iPhone/iPad und eine Beobachtungsstudie mit Lehrkräften sind offen.
