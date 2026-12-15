# Methodenkoffer – Entwicklungsliste

Fächerübergreifende Sammlung für spezialisierte Unterrichtsmethoden, nicht für regelmäßig benutzte Grundwerkzeuge. Eine eigene einklappbare Kachel mit Koffersymbol in derselben Einfügepalette von Editor und Live-Modus; direkt erreichbare Tabellen, Diagramme und Grundelemente bleiben unverändert. Nur tatsächlich nutzbare Methoden anzeigen. Keine Platzhalter, keine deaktivierten Zukunftsbuttons, keine zweite Seitenleiste. Die Datenmodelle bleiben fachneutral.

## Jetzt enthalten
Ein Tipp auf eine Methode fügt sie mit Legende hier ein. Das Blatt mit Plus legt beides auf der direkt folgenden neuen Folie an und wechselt dorthin. Rückgängig kehrt zur Ausgangsfolie zurück. Diese Bedienung gilt auch live.

- **Wertequadrat 2.0** hat zwei Achsentitel und vier Endbeschriftungen. Auf jeder Achse einen Punkt antippen. Gemeinsame Abschnitte liegen auf den echten Koordinaten. Schraffuren bleiben anfangs ausgeschaltet.
- **Nachhaltigkeitsdreieck** zeigt einen relativen Schwerpunkt. Die drei Ecken entsprechen jeweils dem gesamten Gewicht einer Dimension. In der Mitte sind alle Anteile gleich. Die drei Abstände von den gegenüberliegenden Seiten, geteilt durch die Höhe, ergeben zusammen eins. Die Dimensionen und Skalen lassen sich umbenennen. Beim Umbenennen bleibt diese Bedeutung erhalten. Die Methode eignet sich daher nur für eine relative Gewichtung. Raster und Hilfslinien sind optional. Ohne aktive Gruppe zeigen die Hilfslinien die Gleichverteilung.

Im Dreieck einen Punkt setzen oder ziehen. Bei deckungsgleichen Positionen über das Plus dieselbe Position ergänzen. Der Farbpunkt in der Legende hebt eine Gruppe vorübergehend hervor. Damit lässt sich auch bei Überlagerung gezielt ihr Punkt verschieben. Die Gruppenmarke an ihrem Plus ziehen, um nur die Beschriftung zu versetzen. Über das Plus zwischen Nummer, Name, beidem und keiner Beschriftung wählen. Der Gruppenname ist mit der Legende verknüpft.

Beschriftung antippen, direkt tippen oder formatieren. Der Griff mit vier Pfeilen verschiebt den Text. Bei der Legende bleibt der Versatz auf die zugehörige Zeile begrenzt. Legende und Methodenfläche haben eigene Objektgriffe. Lange Texte werden umgebrochen und bei Bedarf für die Fläche eingepasst. Eine gepunktete Linie kennzeichnet eingepasste Achsentexte, ein gestrichelter Rand eingepasste Gruppenmarken. Die ausklappbare Tastatur verwendet im Editor und live dieselbe Texteingabe. Über die Grifffläche lässt sie sich verschieben.

## Speicherung und Prüfung

Bestehende Wertequadrate behalten ihre bisherigen Felder. Titel, Textstile und Anzeigemodi sind optional. Das Dreieck nutzt dieselbe Objekt- und Legendenverknüpfung mit einem eigenen validierten Konfigurationsblock. Gespeichert werden die Gewichte rechts unten und oben. Links unten bleibt der Rest. Nur die Anzeige rundet auf ganze Prozentpunkte. Kopien erhalten eine eigene Verknüpfung. Vorschau und Druck zeichnen Inhalte ohne Bedienflächen.

Die Modelltests laufen mit `npm test`. Für die native Abnahme auf dem Mac `node --import tsx tests/smartboard-native.mjs <Folio.app> <Ausgabe>` und zusätzlich mit dem letzten Argument `board` ausführen. Die Tests erzeugen ein eigenes Profil und synthetische Präsentationen. Sie benötigen pdftotext und bei `FOLIO_DEMO=1` auch ffmpeg.

## Zurückgestellt – nicht Teil dieser Revision
| Methode | Status / nächste didaktische Frage |
|---|---|
| Placemat | Konzept offen: individuelle Beiträge und gemeinsame Ergebnissicherung, Eingabewege am Board. |
| Argumentationswippe | Konzept offen: Argumente sammeln, gewichten und abwägen, ohne eine fachlich oder normativ automatische Entscheidung zu erzwingen. |
| Lebendige Karte | Konzept offen: geeignete Aufgabenstellung und Interaktion zwischen Karte und Aussagen, ohne Spezialmaterial vorauszusetzen. |
| Lebendiges Modell | Konzept offen: Lernende verknüpfen Modell und Erklärung; zunächst didaktisches Bedienkonzept statt Implementierung. |

Erst nach ausdrücklicher Beauftragung einzeln konzipieren, programmieren und im realen Unterricht erproben. Kein eigener Geografie- oder Biologie-Baukasten, keine doppelten Implementierungen.

## Spätere Vorhaben zur Bedienung

- Für die lokale Texterkennung „Schnell erkennen“ und „Genau erkennen“ getrennt erproben. Beide Varianten sollen abbrechbar sein und Korrekturen vor der Übernahme erlauben. Die bisherige präzise Erkennung bleibt erhalten.
- Eine aufklappbare Bildschirmtastatur für das Smartboard eigenständig konzipieren. Sie braucht große Tasten, deutsche Umlaute, Zahlen und fachtypische Zeichen.

Diese Vorhaben sind zurückgestellt. Sie erhalten bis zur Umsetzung keine Platzhalter in der Oberfläche.
