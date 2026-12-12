# Typografie und PDF

| Mitgelieferte Familie | Einsatz |
| --- | --- |
| DM Sans | Neutraler Fließtext und Programmoberfläche |
| DM Serif Display | Prägnante Überschriften |
| Atkinson Hyperlegible | Gut unterscheidbare Zeichen für Unterrichtsmaterialien |
| Source Serif 4 | Längere Lesetexte und Quellen |
| Barlow Condensed | Beschriftungen bei wenig Breite |
| IBM Plex Mono | Code, Tabellenwerte und Zeichenfolgen |
| Nunito | Runde, offene Formen |
| STIX Two Text | Wissenschaftliche Texte einschließlich griechischer Buchstaben |

Die Fontsource-Pakete enthalten lokal mitgelieferte WOFF2-/WOFF-Dateien. Die Lizenz jeder Familie steht im produktiven Build unter `legal/@fontsource/<Paket>/LICENSE` (SIL Open Font License 1.1). Eine Liste der genauen Paketversionen enthält `package-lock.json`. Normale, fette und kursive Schnitte werden je nach Familie mitgeliefert. Bei einem fehlenden Gewicht verwendet Chromium den nächsten vorhandenen Schnitt oder synthetische Hervorhebung. STIX Two Text dient als mitgelieferte Ausweichschrift für zusätzliche Zeichen. Seltene Unicode-Zeichen außerhalb der gelieferten Zeichensätze können auf Systemschriften zurückfallen. Früher ausdrücklich gewählte Familien wie Georgia bleiben im Projekt erhalten und erscheinen im Auswahlfeld mit „Systemschrift“. Ein bewusster Wechsel auf eine mitgelieferte Familie vereinheitlicht solche Projekte.

PDF.js erzeugt für die interaktive Darstellung eine Vorschau pro Seite mit langer Kante bis 2560 Pixeln und höchstens 2,5-fachem Maßstab. Der Export in Electron zerlegt die ausgewählte Folie an PDF-Elementen entlang ihrer tatsächlichen Stapelreihenfolge. Chromium setzt die übrigen transparenten Teilflächen als Vektordruck. pdf-lib fügt Originalseiten als PDF-Form-Objekte zwischen die Teilflächen ein. Der Export übernimmt Seitenzuschnitt, Seitendrehung, Objektrotation, Position und die Bildanpassungen Einpassen, Ausfüllen und Strecken. Suchbarer Originaltext bleibt bei diesem Weg erhalten. Im Original in Pfade umgewandelte Buchstaben und gescannte Dokumente enthalten bereits keine Textzeichen.

Bei teiltransparenten PDF-Objekten dient deren Vorschau als Druckelement. Bei nicht unterstützten Quelldokumenten, beispielsweise PDF-Seiten mit Annotationen, greift der reguläre Chromium-Druckpfad für die Auswahl. Eine Meldung weist auf diesen Rückfall hin. Das Browser-Druckdialogverfahren nutzt grundsätzlich die Vorschauen für PDF-Objekte. In alten Projekten, die nur ein Rasterbild einer importierten Seite enthalten, kann das Original durch erneuten Import ergänzt werden. Alle Druckpfade erhalten eigenen Folio-Text als Chromium-Text, soweit die Druckengine dies unterstützt. Interaktive Steuerelemente werden ausgeblendet.

Der Unterrichtstest erzeugt einen lokalen Prüfbeleg mit Text, Vektorflächen und einer gedrehten zweiten Seite. Eine echte externe Canva-Datei wurde zusätzlich im Testlauf verwendet. Sie ist über den dokumentierten Git-Blob reproduzierbar und wird nicht in den Lieferpaketen weitergegeben. [Originalquelle](https://github.com/NassimEH/Presentation-Femmes-Entreprise)

## Zeichnungen, Abdeckungen und Einblendreihenfolge

Der PDF-Export zeigt den letzten Einblendzustand jeder gewählten Folie. Dauerhaft ausgeblendete Elemente fehlen. Formabdeckungen bleiben auf ihrer Ebene an der gespeicherten Position. Der darunterliegende Inhalt kann in der PDF-Datei weiterhin enthalten sein. Für vertrauliche Lösungen ist eine eigene Fassung erforderlich, aus der diese Inhalte entfernt wurden.

Stiftstriche werden als SVG-Pfade gedruckt. Für Textmarker über eingebetteten Original-PDFs zeichnet Folio den Vektorpfad direkt auf die PDF-Seite und verwendet die PDF-Mischmethode Darken. Anwendungen erhalten ihre statische Darstellung. Laserpunkt, Verdunklung, Auswahlrahmen und Ausrichtungshilfen werden ausschließlich in der interaktiven Ansicht gezeichnet. Der Druckplan kann später eine gezielte Auswahl von Einblendschritten für Schüler- und Lösungsfassungen aufnehmen.

Bei einer nativen Ausgabe mit Tafelmarkierungen verwendet Folio den Vektorkompositor auch für Projekte, die ausschließlich Folio-Text und -Formen enthalten. Der Test `tests/marker-ohne-pdf.py` vergleicht die gerasterten Schriftpixel von Referenzseite und markierter Seite desselben nativen Exports. Eine Dokumentenkamera erscheint als Platzhalter. Übernommene Standbilder werden als reguläre Bildobjekte ausgegeben.

## Runde 07

Der PDF-Druck verwendet für lokale Audio- und Videoelemente eine beschriftete statische Fläche. Tabellenzellen erscheinen mit ihren Texten, Flächen und Rahmen. Gerade und rechtwinklige Pfeile verwenden dieselben aufgelösten Endpunkte wie die Folienansicht. Die native Prüfung hat die Tabelleninhalte nach einem Projektneustart aus dem exportierten PDF extrahiert.

Formbeschriftungen verwenden im PDF dieselbe Textfläche wie im Editor und bleiben in der nativen Ausgabe als Text durchsuchbar. Der flüchtige Aufdeckzustand einer Unterrichtssitzung verändert den gespeicherten PDF-Ausgangsstand nicht.
