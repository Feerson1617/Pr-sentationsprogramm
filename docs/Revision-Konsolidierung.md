# Folio – Konsolidierungsrevision: Übergabe an Codex

## Auftrag und Ausgangslage

Der Nutzer hat am 12.12.2026 entschieden, die bestehende Anwendung aus Lehrkraftperspektive zu konsolidieren: weniger gleichrangige Bedienoptionen, zusammenhängende Arbeitswege, direkte Bedienung an der Folie, keine neue Funktionssammlung. ChatGPT übernimmt die erste zusammenhängende Quellcode-Runde; Codex übernimmt danach die native Integration, echte Bedienprüfung und die bewusst offenen Restarbeiten.

- Revisionszweig: `revision/folio-konsolidierung-chatgpt`.
- Ausgangscommit: `5cf9953d442d7f474f247bc2c62cf724927d2c72` (Unterricht-Plus-Nachkorrektur).
- Reguläre Freigabe bleibt `ae1106986dd47cde5a7691f228c01b2db1cb8399`. Main, Freigabe, bestehende App und persönliche Bibliothek wurden nicht verändert.
- Nicht ungeprüft zusammenführen oder veröffentlichen. Vor lokalem Checkout uncommittete Änderungen sichern; parallele Branchänderungen prüfen. Keine Force-Pushes, keine neue FolioTest-App.

## Implementiert – tatsächlicher Quellcode, nicht nur Entwurf

| Bereich | Änderung | Wichtige Dateien |
|---|---|---|
| Einfügepalette und Live-Navigation | Häufige Elemente direkt, übrige unter Material, Tafelbausteine, Kamera/Medien, Klassenorganisation; Zeichnen und Ergebnisse nur über Live-Navigation. Verschiedene Symbole für Zoom, Verschieben, neue Folie, Vollbild. Editor-Einfügen bleibt erhalten, keine Live-Inspector-Leiste. | App.tsx, style.css |
| Zeitwerkzeuge | Countdown direkt, Stoppuhr/Arbeitsphasen am selben Einstieg; Sozialform und Namens-/Gruppenauswahl zusammen. Vier Kombinationen aus Foliengültigkeit und Lebensdauer, unabhängig voneinander. | App.tsx, widget-scope.ts, Applications.tsx, model.ts |
| Messwerte | Standardmäßig kompakte Drehräder; weitere Stellen/Vorzeichen bei Bedarf, alternative direkte Zahleneingabe. Fachlich korrekte Einheitenumrechnung. Parallele Messreihen können eine vorhandene freie Zelle desselben X-Werts befüllen; Wiederholungsmessung bleibt Standard, kein implizites Überschreiben. Bei Rohdatentabellen stabile Zeilenidentität. | LiveMeasurements.tsx, live-measurements.ts |
| Auswertung | Ergebnis als native Tabelle standardmäßig an Rohdaten gebunden, alternative Momentaufnahme. Stabile Spalten-/Kopfzeilen-IDs, automatische Aktualisierung bei Dokumentänderungen, explizite Entkopplung, keine manuelle Überschreibung der gebundenen Werte. Fehlende Quelle/Spalte/Kopfzeile liefert Platzhalter statt alter Werte. Kopieren/Transfer remappt IDs; Schüler-PDF entfernt abgedeckte Abhängigkeiten. | statistics.ts, StatisticsDialog.tsx, model.ts, useStudio.ts, validation.ts, slide-transfer.ts, TableElement.tsx, Inspector.tsx, SlideView.tsx, pdf-editions.ts |
| Wirkungsgefüge | Beschriftete geeignete Formen können Ausgangspunkt sein. Vorhandene Karten direkt über Objektmenü verbinden, gerichtete Doppelung verhindern, Rückkopplung über versetzte Anker. Bestehende Karten nicht verschieben. Alte Gefüge bleiben erweiterbar. | board-generators.ts, App.tsx, SlideView.tsx |
| Kontextaktionen | Primäraktion nach Objekttyp (Bild/Ausschnitt, Pfeil/Beschriftung, Tabelle/Auswertung, Timer/Einstellungen, Diagramm/Messwert, Kamerastandbild/Vergleich); allgemeine Aktionen bleiben erreichbar. | App.tsx |
| Kamera und Material | Standbild mit tatsächlich gewähltem Zoom, Drehung und Ausschnitt in vorhandene Materialwerkstatt zum Vergleich; kein automatischer Dateispeicher. Ausschnitt berücksichtigt Kameraparameter. Spät eintreffende Dialogergebnisse nach Folien-/Sitzungswechsel verwerfen. | App.tsx |
| Farben | Tafel bietet persönliche und Präsentationsfarben zusätzlich zur kleinen Grundauswahl, Timer nutzt persönliche Farben. | BoardPalette.tsx, LiveTimerSettings.tsx |
| Bibliothek | Präsentation direkt starten ohne vorherige Bedienung des Editors; bisherige Bereitschaftsprüfung bleibt. | Library.tsx, App.tsx |
| Live-Ende | Keine Speicherentscheidung bei unverändertem dauerhaftem Dokument (reine Uhrzustände und temporäre Werkzeuge). Bei echter Änderung: Zahl geänderter Folien, Unterrichtsfassung bevorzugt, ursprüngliche Präsentation bleibt bis zur ausdrücklichen Übernahme unberührt. | model.ts, useStudio.ts, App.tsx |

Die Änderungen sind in separaten nachvollziehbaren Commits enthalten: 84b318e (Messwerte), 7cee78a (Sitzungslogik, Bibliothek), 90ebf7d (Palette), 7813c1e (isolierte CI), de44583 (Gefüge, Kamera, Farben), 7175037 (Statistik und Guards), e63da6e (Statistiktests).

## Prüfstand / Grenzen

- Separater Linux-Quellworkflow `folio-revision-check.yml`, nur für Revisionszweig, keine Schreibberechtigung und keine Veröffentlichung. Führt Installation, TypeScript/Vite-Build, Modell-/Regressionstests sowie bestehende Widget-, SCORM-Bundle- und Updater-Sicherheitstests aus.
- Erfolgreiche Läufe bis einschließlich 7813c1e, de44583 und 7175037: 48946207376, 48946566796, 48947147112. Den endgültigen Commit und seinen Lauf zusätzlich prüfen; keine Aussage über native Funktionsfähigkeit allein aus Linux-CI ableiten.
- Alter nativer Lauf 48943046479 scheiterte beim Doppelklick auf eine horizontale SVG-Polyline. Die Teständerung ermittelt den wirklichen Pfadmittelpunkt über SVG-Koordinaten und führt echten Maus-Doppelklick mit Hit-Test und Trusted-Ereignis aus. Das ist eine plausible Korrektur des Testwegs, noch kein bestandener macOS-Nachweis.
- Neue automatisierte Regressionstests: parallele Messreihen, expliziter Zielzeilenschutz, Sitzungsdauer/Gültigkeit, persistenter Unterschied, bestehende und rückgerichtete Beziehungen, gebundene Statistik, veränderte Spalten/Kopfzeile, Kopie/Transfer, fehlende Quelle und Schülerexport.
- Keine native Folio.app hier gestartet, kein persönliches Profil/Dateisystem angefasst, keine echten neuen Screenshots oder Laufzeitvideos erstellt. UI-Änderungen sind Kandidaten bis zur Sicht- und Interaktionsprüfung. Insbesondere Dialogfokus, Renderer-Integration, Layout in kleinen Viewports und Vollbild sowie Bibliothek-Direktstart prüfen.

## Verbindlicher Auftrag an Codex

**1. Stand integrieren und unabhängig prüfen.** Revisionszweig abrufen, exakten Head festhalten, lokale Änderungen und jüngere Ausgangsbranch-Änderungen vergleichen. Keine alten Zwischenstände zurückrollen. Vor Änderungen CI-Resultate nachvollziehen. Prüfe jede implementierte Funktion nativ auf dem tatsächlichen Apple-Silicon-Bundle und in einem isolierten Prüfprofil. Behebe echte Fehler, statt bestehende Anforderungen oder Assertions zu streichen. Beachte mögliche weitere alte Testselektoren, die an die neue sichtbare Palette angepasst werden müssen.

**2. Noch offene Konsolidierung technisch vervollständigen.** Hier bewusst keine ungetestete Großumstellung der nativen Schnittstellen:
- Einheitliches Zeitwerkzeug-Verhalten von nativem Countdown, HTML-Stoppuhr und Arbeitsphasen: Start/Pause/Reset, Signale, Gestaltung, konsistente Foliengültigkeit/Lebensdauer. Bestehende Timersteuerung direkt an der Uhr und Name/Farbe/Signal über Objekt-Plus behalten. Eine kompakte Kombination von Arbeitsphase, Zeit und Sozialform nur aus bestehenden Funktionen zusammenführen, nicht als weitere große Werkzeugfamilie.
- Materialwege tatsächlich verzahnen: ein klarer Aufnahme-/Anzeigen-/Einfügen-/Vergleichsablauf für vorhandene Dateitypen und Dokumentenkamera. Importformate und Verlustfreiheit bewahren; Vorschau und dauerhafte Übernahme deutlich trennen. PDF, Office und native Medienpfade lokal prüfen. Keine automatische Ablage von Schülerarbeiten.
- Sichtbarkeit (verbergen, aufdecken, schrittweise zeigen, Link) im Editor/Kontext sinnvoll gruppieren; bestehende Semantik und Schülerexport unverändert schützen. Verbundene Statistiken bei verdeckter Quelle auch auf Präsentations-/Referentenansicht und Export prüfen. Prüfe Rückgängig für alle neuen Aktionen.
- In der Materialbibliothek Wiederverwendung und Vorlagen übersichtlich mit bestehenden Sammlungen verzahnen; Direktstart und PDF-Ausgabe nicht verschlechtern.
- Zeichenwerkzeuge: gemeinsame Farbauswahl, Zoom und Gruppeninteraktion prüfen. Bestehende Undo-Logik nutzen, keine zweite Historie.

**3. Realistische Abnahmeszenarien statt bloßer Klicknachweise.**
- Vorhandene eigene Präsentation öffnen, direkt präsentieren; Folienwechsel und exakter Rückweg; Tastatur, Maus und kleines Display.
- Biologie: Tabelle anlegen, mehrere Messreihen mit verschiedenen Einheiten erfassen, freie Zelle einer Reihe bewusst ergänzen, Wiederholungen getrennt erfassen; Korrektur der Rohdaten aktualisiert Diagramm und Statistik; einmal Undo/Redo; Präsentation erneut öffnen und Ergebniswerte vergleichen. Nullwerte, fehlende und ungültige Werte, Dezimaltrennzeichen, negative Werte und lange Zahlen prüfen. Bei verdeckten Daten keine unbeabsichtigte Ausgabe.
- Geographie: Karten beschriften, bereits vorhandene Karten verbinden, beide Pfeilrichtungen, Verzweigen, Verschieben, Duplizieren, Löschen, Undo. Pfeilbeschriftung auf der Linie und lesbar, echte Hit-Ziele.
- Live: häufige Palette ohne Inspector; alle bisherigen Werkzeuge auffindbar, keine ungewollte Menüüberlagerung. Tafel-Zoom/Pan, Undo, Vollbild, neue Folie. Timername, -farbe und -signal unverändert erreichbar. Temporärer Timer/Stoppuhr auf einer bzw. allen Folien; dauerhaft und temporär unabhängig.
- Material: eingefrorenes Kamerabild zuschneiden, drehen, mit Arbeitsblatt vergleichen; nur bewusste Übernahme speichert das Ergebnis. Abbruch, Folienwechsel während Import, ungültige Datei und Dateinamenprivatsphäre. Physische iPhone-/USB-Kamera nur als geprüft ausweisen, wenn tatsächlich verfügbar.
- Ende einer reinen Präsentation ohne Inhaltsänderung, Ende mit Änderungen, Speichern als Unterrichtsfassung, Übernehmen/Verwerfen; bestehendes Original, App-Bibliothek und Wiederherstellung prüfen. Mehrere Präsentationen/Dateien, verdeckte und globale Objekte, PDF und Handout/Schülerfassung, Bibliotheksdirektstart, Referentenansicht.
- Bestehende volle Regression und regulärer macOS-Workflow. Ausfall der Referentenansicht/Export/Kamera darf Live-Präsentation nicht blockieren. M1-Laufzeit bei typischem Unterrichtsbestand messen; Geräte-/Boardprüfung getrennt kennzeichnen.

**4. Lieferung.** Die reguläre Folio-Entwicklungs-App mit den vorhandenen Projektbefehlen bauen, ohne persönliches Profil zu überschreiben; zum festen App-Pfad und Desktop-Alias erst nach erfolgreicher lokaler Abnahme aktualisieren. Zusätzlich kleines Sichtprüfungs-ZIP auf dem Mac-Desktop mit echten Screenshots aller geänderten Arbeitswege, kurzen Laufzeit-Demos, Tests/Build-Logs, Commit-ID und klarer Restmängelliste. Keine simulierten Screenshots und keine bloße Behauptung einer Geräteprüfung. Eine reguläre Release-Veröffentlichung und Aktualisierung von freigabe/folio erst nach ausdrücklicher neuer Freigabe und vollständiger Prüfung; kein allgemeiner SCORM-Export.

## Entscheidungen

Der normale Editor bleibt vollwertig; ausschließlich die Live-Einfügepalette wurde umgeordnet. Häufiger Countdown bleibt direkt einfügbar, statt immer einen Auswahl-Dialog zu erzwingen. Wiederholungen von Messungen werden nicht automatisch zusammengelegt. Gebundene Statistiken speichern eine optionale zusätzliche Objekt-Eigenschaft im bestehenden Dokumentmodell, kein neues globales Dateiformat; Daten- und Abwärtskompatibilität dennoch nativ prüfen. Eine allein kopierte gebundene Tabelle ohne Quelle zeigt bewusst keine alten Werte; wer eine dauerhafte Momentaufnahme benötigt, entkoppelt ausdrücklich. Ein unveränderter Live-Stand wird ohne unnötige Dialoge verworfen, echte dauerhafte Änderungen erfordern eine Entscheidung. Keine neuen Netzwerkfunktionen oder eigenständigen Widgets.

## Lokale Fertigstellung auf Apple Silicon

Der native Prüflauf verwendet eine reguläre Folio.app, temporäre Benutzerprofile und eine separate Bibliothek. Der Bibliotheksdirektstart kehrt nach dem Präsentieren zur bisherigen Suche, zum gewählten Ordner und zur Ansicht zurück. Eigene Vorlagen, Bildersammlung und Anwendungen sind dort gemeinsam erreichbar. Die Materialansicht öffnet auch PPTX über den bestehenden Grundimport. Beim Folien- oder Sitzungswechsel verfallen laufende Importvorgänge.

Neu eingefügte Live-Zeitwerkzeuge gelten zunächst für die aktuelle Folie und Unterrichtsstunde. Gültigkeit und Lebensdauer lassen sich im Objektmenü getrennt ändern. Eine laufende eingebaute Stoppuhr oder Arbeitsphase behält ihren Zustand beim Folienwechsel. Die Arbeitsphasen verbinden Phasennamen, Dauer und optionale Sozialform. Stoppuhr und Phasen bieten Farbe und optionalen Signalton direkt im Werkzeug. Bei einer vorbereiteten Uhr bleiben die bestehenden Einstellungen erhalten.

Verdeckte Datenquellen sperren ihre gebundenen Auswertungen und Diagramme auch in der Referentenansicht. Der Schülerexport entfernt abhängige Inhalte. Die Lehrkraft kann Einblendschritt, Folienlink und anfängliche Verdeckung am Objekt im Editor einstellen.

Für die gezielte Wiederholung auf macOS wird `FOLIO_APP` auf das signierte Prüfbundle und `RUNNER_TEMP` auf einen Prüfungsordner gesetzt. `node --import tsx tests/konsolidierung-native.mjs Biologie` führt einen Unterrichtsweg aus. Weitere Szenarien heißen `Geographie`, `Bibliothek`, `Zeitwerkzeuge`, `Kamera`, `Sichtbarkeit`, `Tafel` und `Abbruch`. `Sichtbarkeit` prüft mit `pdftotext` den tatsächlich exportierten Schülertext. `FOLIO_ALTDATEI` ermöglicht die zusätzliche Öffnung einer Kopie einer vorhandenen Präsentation. `FOLIO_DEMO=1` zeichnet das isolierte Prüffenster auf. Das Kameraszenario verwendet ein synthetisches Videosignal. Die konkreten Ergebnisse, Geräteprüfungen und Laufzeiten stehen im lokalen Sichtprüfungsarchiv.
