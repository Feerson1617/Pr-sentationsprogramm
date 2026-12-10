# Kurze Bedienungswege

Für diese und künftige Runden gilt die in [AGENTS.md](../AGENTS.md) festgehaltene Usability-Maxime. Die Angaben beschreiben beobachtete Eingabewege. Lehrerurteile über Verständlichkeit und Ergonomie sind noch offen.

| Bereich | Geprüfter oder verkürzter Bedienungsweg |
| --- | --- |
| Tabelle anlegen | Ein Klick auf **Tabelle** setzt eine sofort bearbeitbare 3×3-Tabelle. Der Rechtsklick auf das Werkzeug öffnet bei Bedarf die Wahl der Startmaße. |
| Tabellenmaße | Direkt an der inneren Trennlinie ziehen. Nur die beiden benachbarten Zeilen oder Spalten teilen ihre gemeinsame Fläche neu auf. Schrift, übrige Zellmaße und äußerer Rahmen bleiben erhalten. Die acht äußeren Griffe skalieren weiterhin das Objekt. Zahlenwerte bleiben unter **Tabellenmaße** verfügbar. |
| Tabellenstruktur | Die Pluszeichen sitzen auf Höhe der Einfügeposition. Bei Mausbedienung erscheinen sie beim Zeigen, zusätzlich am aktuellen Zellrand. Die kleinen Randmarken wählen Zeilen oder Spalten und öffnen das zugehörige Menü. **Löschen**, **Duplizieren**, **Gleichmäßig verteilen** und Farben wirken auf die Auswahl. Die letzte Zeile oder Spalte lässt sich nicht löschen. |
| Zelltext und Format | Tippen ersetzt den Text der ausgewählten Zelle. Doppelklick oder F2 öffnet vorhandenen Text. Tab und Umschalt-Tab wechseln zur nächsten bzw. vorigen Zelle. Pfeiltasten wechseln außerhalb der Eingabe die Zelle. Umschalt-Eingabe fügt einen Zeilenumbruch ein. Bereich durch Ziehen oder Umschalt-Klick auswählen. ⌘-Klick bzw. Strg-Klick nimmt einzelne Zellen hinzu. |
| Mehrere Zeilen oder Spalten | Nach Auswahl einer Randmarke schließen Escape oder ein Klick außerhalb das Menü. Umschalt-Klick auf die letzte Marke wählt den Bereich. Für Touch im Randmenü **Auswahl bis zum nächsten Randklick erweitern** wählen. Füllfarbe, Textfarbe, Fettdruck und Ausrichtung gemeinsam ändern. |
| Materialbibliothek und Vorlagen | Bestehende Bibliothek über die Kopfzeile öffnen. Eine Miniatur bietet **Als Vorlage speichern** und **Vorlage einfügen** unmittelbar im Kontextmenü. Die Verwaltung bleibt im Vorlagendialog. Eingefügte Kopien bleiben unabhängig. |
| Folien und Objekte | Miniaturen direkt umsortieren. Bilddateien auf die Folienposition ziehen. Mehrfachauswahl, gemeinsame Griffe und Einrasten verwenden. Ebenen, Formate und Gruppen lassen sich am Objekt bedienen. Die Eigenschaftsleiste bietet ergänzend präzise Werte. |
| Gestaltung | Präsentationsvorgaben sind zunächst eingeklappt. Eine bewusste Übertragung auf bestehende Folien benötigt einen Klick. Undo stellt den vorherigen Gesamtzustand wieder her. |
| Live, Tafel, Timer, Medien und Anwendungen | F5 startet Live. T öffnet die Werkzeuge. Tafelstriche, Timer und Medien haben direkte Bedienelemente. Nur die gesonderte Link-Schaltfläche löst einen Foliensprung aus. Interaktive Anwendungen behalten ihre eigene Eingabe. |
| Import, Export und Bibliotheksänderungen | Bei PDF-Seitenauswahl, Dateiziel, irreversiblen Bibliotheksänderungen und den drei unterschiedlichen Live-Abschlussentscheidungen bleiben die Auswahl- oder Bestätigungsdialoge erhalten. Der direkte PDF-Export steht auch am Bibliothekseintrag bereit. |

## Abnahme auf dem M1

`npm run test:tabellenbedienung` zählt vertrauenswürdige Pointer- und Klickereignisse im nativen Electron-Renderer. Ab bereits ausgewählter Tabelle wurden für jede Größenänderung ein Zug, für jedes Einfügen ein Klick und für das Löschen über Randmarke und Menü zwei Klicks gemessen. Direkte Tastatureingabe in der ausgewählten Zelle erforderte keinen Klick. Der alternative Doppelklick wurde als zwei Klickereignisse gezählt. Der Mauszug läuft mit kurz ausgeblendetem Testfenster, damit der physische Zeiger des Mac ihn nicht unterbricht. Die Touch-Eingabe wurde über Chromiums Eingabeschnittstelle ausgelöst.
