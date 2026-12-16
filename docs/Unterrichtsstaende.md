# Unterrichtsstände und Methodenkoffer

## Arbeiten auf der Folie

Im Methodenkoffer fügt die große Taste eine Methode auf der offenen Folie ein. Die Taste mit dem Blatt daneben legt eine neue Folie an. Bei Wippe, Sortierboard und langen Lebenslinien schaltet das Raster oben zur Gesamtübersicht. Eine Karte öffnet sich aus der Übersicht direkt zur Bearbeitung. Ein Tipp auf den Verlauf öffnet die zugehörigen zehn Ereignisse. Eine fehlende Bewertung erzeugt keinen Punkt.

Die Wippe berücksichtigt alle zugeordneten, sichtbaren Argumente. Allein der horizontale Abstand vom Drehpunkt und die Seite bestimmen ihren Einfluss. Die Übersicht zeigt dieselben Positionen, komprimiert hohe Stapel und lässt sich über die Textliste lesen. Gemeinsam verschobene Argumente behalten ihre Abstände. An der Außenkante stoppt die ganze Auswahl.

Für persönliche Einschätzungen die Positionslinie wählen. Direktes Antippen der Linie setzt einen Punkt. Über „Name“ lässt sich eine Karte in die Ablage legen. Beide lassen sich verschieben und durch Antippen bearbeiten. Auch starke einseitige Belegung erzeugt kein Gesamturteil.

Im Sortierboard öffnet „Felder“ die Layoutauswahl. „SWOT-Analyse“ trennt interne und externe sowie förderliche und hinderliche Aspekte. Die vier Achsenbegriffe sind auf der Folie bearbeitbar. Die englischen Ergänzungen lassen sich unter „Felder“ einblenden. Im „Venn-Diagramm“ werden gemeinsame Aussagen in die echte Überlappung beider Flächen gezogen. Farben und Transparenz verändern keine Zuordnung. Beim Wechsel der Vorlage gehen die Karten zurück in die Ablage. Ein Wechsel zu einer freien Anordnung behält die bestehenden Kategorien und Zuordnungen.

## Verdeckte Inhalte und Vergleich

Das durchgestrichene Auge an Karten, Kategorien und Lebenslinien bereitet einen Beitrag vor. Verdeckt bleibt er in der Live-Sitzung bis zum Antippen des Auges. Bei der Wippe trägt er bis dahin auch kein Gewicht. Rückgängig verdeckt ihn wieder. Ein erneuter Präsentationsstart setzt die Freigaben zurück. Ein dauerhaft ausgeblendeter Verlauf wird auch nach dem Aufdecken nur angezeigt, wenn er eingeschaltet ist.

„Zwischenstand festhalten“ im Methodenkoffer sichert die sichtbare Folie. Das Objektmenü und bei geeigneten Methoden „Stand“ im Aktionsring sichern den verbundenen Bereich. Im Editor gelten verdeckte Lösungen für die Sicherung als geschlossen. In der Unterrichtssitzung zählen der aktuelle Einblendschritt und die bereits gezeigten Beiträge. Wer einen aufgedeckten Beitrag festhält, übernimmt ihn bewusst in den Stand. Notizen, temporäre Werkzeuge, der laufende Kamerastream und flüchtige Bedienzustände werden nicht mitgesichert.

„Stände vergleichen“ öffnet zwei Ansichten für dieselbe Folie. Links und rechts lassen sich gespeicherte Stände wählen, rechts auch die aktuelle Folie. Die Ansichten sind schreibgeschützt. „Als Folie“ legt eine bearbeitbare Kopie an. Der PDF-Befehl gibt einen Stand oder beide nacheinander aus. Große Methoden erhalten Fortsetzungsseiten. Im normalen Schüler-PDF bleiben vorbereitete Lösungen und die Sammlung der Zwischenstände ausgespart. Für die Weitergabe einer aufgedeckten Folie in der Live-Sitzung ausdrücklich „Sichtbarer Stand der aktuellen Folie“ wählen.

## Persönliche Vorlagen

Das Objektmenü speichert den gewählten Methodenbereich. Im Methodenkoffer lässt sich die Folie als Vorlage speichern. „Gestaltung und Struktur“ behält feste Beschriftungen, Fragen, Kategorien, Matrixüberschriften, Ereignisse und Legenden. Diese Felder vor der Wiederverwendung auf personenbezogene Angaben prüfen. Einträge, Positionen, Bewertungen und hochgeladene Materialien entfallen. Bei einer Kartenmethode dient die Gestaltung der ersten Karte als Vorgabe. „Vollständig mit Inhalten“ schließt auch vorbereitete Lösungen ein. Persönliche Methoden liegen mit den übrigen Folienvorlagen in der gewählten Materialbibliothek.

## Prüfen mit isoliertem Profil

Die Dokumentversion 4 schützt neue Daten vor dem Öffnen in nicht kompatiblen Ständen. Ältere Projekte bleiben lesbar. Ein Zwischenstand enthält lokale Folienelemente ohne weitere Zwischenstände. Medien bleiben im Dokument und werden beim Folientransfer einschließlich der Referenzen neu zugeordnet.

Die Quelltests laufen mit `npm test`. Für die nativen Prüfungen `FOLIO_APP` auf das gebaute Apple-Silicon-Bundle und `RUNNER_TEMP` auf ein eigenes Prüfverzeichnis setzen. `node --import tsx tests/methods-native.mjs Stände` startet das Fenster mit einem neuen Profil. Weitere Szenarien heißen Überblick, Vorlagen, Augen, SWOT, Venn, Position und Verlauf. Verlauf prüft die gespeicherten Stände nach einem Neustart ohne Aufnahme. Für die bisherigen sieben Szenarien sowie SWOT, Venn und Position aktiviert `FOLIO_METHOD_PDF=1` die zusätzliche Textprüfung per pdftotext. Der Fokus- und Abbruchtest benötigt einen entsperrten Mac und ein ungestörtes Testfenster.
