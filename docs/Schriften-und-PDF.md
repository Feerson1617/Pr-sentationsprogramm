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
