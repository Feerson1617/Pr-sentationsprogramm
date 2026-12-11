# Unterricht Plus – Entwicklung auf Basis 06a0eef

## Paket A: Material im laufenden Unterricht
Schülerergebnisse über die Live-Navigation öffnen oder Dateien direkt auf diese Schaltfläche ziehen. Bis zu vier lokale Bild-, PDF-, DOCX- oder MysteryBoard-Ergebnisse vergleichen; Seiten einzeln wählen, vergrößern oder zwei Rasterbilder überlagern. Keine Dateinamen in der Projektion, keine automatische Anonymisierung der sichtbaren Inhalte. Vorschauen sind flüchtig, erst die bewusste Übernahme verändert die aktuelle Folie (ein Undo-Schritt). Bei PDFs übernimmt diese Funktion nur das Bild der ausgewählten Seite, nicht die ursprüngliche PDF-Datei mit möglicherweise weiteren Schülerarbeiten.

Ausschnitt aus dem Originalbild, der Vorschau einer PDF-Seite oder einem eingefrorenen Kameraframe: Rahmen ziehen, als eigenständiges Bild übernehmen oder mit Apple Vision lokal erkennen. Text wird erst nach sichtbarer Korrektur übernommen. Keine Garantie für Handschrift, Fachbegriffe oder Lesereihenfolge. Der Ausschnitt speichert keine außerhalb des Rahmens liegenden Originalpixel; maximal 4096 Pixel Kantenlänge/16 Mio. Pixel. Kein neuer externer Dienst.

Die vorhandenen Importwege bleiben unverändert. Physisches Smartboard und Unterrichtszeitmessung (insbesondere das 1–2-Sekunden-Ziel) sind gesondert zu prüfen.

## Paket B: differenzierte PDF-Ausgabe
Im bestehenden PDF-Export (auch direkt in der Materialbibliothek) zwischen vollständiger Lösungsfassung und Schülerfassung wählen; optional zwei oder vier Folien pro A4-Seite. Die Schülerfassung lässt verdeckte/ausgeblendete Objekte sowie damit verknüpfte Pfeile und abgeleitete Diagramme tatsächlich weg. Bei dieser Fassung werden ursprüngliche PDF-Seiten als bestehende Bildvorschau ausgegeben, nicht als verdeckt beschneidbare Original-PDF-Ressource. Nicht als allgemeine Anonymisierung oder PDF-Schwärzungsfunktion verwenden: Inhalte in sichtbaren Bildern und Texten werden nicht automatisch erkannt. Originalprojekt und bestehender Standardexport bleiben unverändert.

## Paket C: Messwertauswertung
Im Kontextmenü einer Tabelle **Messwerte auswerten** öffnen; Spalten und Kopfzeile bewusst wählen. Anzahl gültiger Werte, Minimum, Maximum, Mittelwert, prozentuale Änderung vom ersten zum letzten gültigen Wert bei positivem Startwert sowie Fehlwerte werden nachvollziehbar angezeigt. Ergebnis als native Folio-Tabelle übernehmen. Rohwerte werden nicht verändert. In Punktdiagrammen und numerischen Liniendiagrammen kann eine optionale lineare Trendlinie über die vorhandenen Messpunkte eingeblendet werden. Keine Interpolation fehlender Messungen, keine Extrapolation außerhalb des beobachteten X-Bereichs, keine Regression auf kategorialen Achsen. PDF und Vorschau verwenden den gemeinsamen Diagrammrenderer.
