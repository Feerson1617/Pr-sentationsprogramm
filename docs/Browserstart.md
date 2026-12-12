# Folio im Browser starten

Die vollständige Commit-Kennung steht in `COMMIT.txt`. Das ZIP vollständig entpacken. Im Ordner mit `dist` und `tests` im Terminal ausführen:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

In einem aktuellen Chromium **http://127.0.0.1:8765/dist/** öffnen. Python 3 und Chromium genügen. Beim ersten Start erscheint „Licht und Schatten“. Strg+C beendet den Server. Für dieselbe Browserbibliothek beim nächsten Start denselben Port, Hostnamen und dasselbe Browserprofil verwenden.

**Eigenständig prüfen.** In einem frischen Chromium-Profil bei unterbrochener Internetverbindung **http://127.0.0.1:8765/tests/offline/Laufzeitpruefung.html** öffnen und „Prüfung starten“ wählen. Die Testseite bedient den produktiven Build. Sie öffnet das Beispiel, lädt alle acht Schriftfamilien, startet einen Live-Countdown, importiert eine farbig geprüfte PDF-Seite, lädt die Sitzung erneut und verwirft die Teststunde. Anschließend prüft sie die SHA-256-Werte aller Build-Dateien und kompiliert die lokalen WASM-Module.

**Umfang.** Die Browserbibliothek verwendet IndexedDB. Projektimport, Projektexport, Unterrichtsfassungen, PDF-Import und der Chromium-Druckdialog sind verfügbar. Im Browser werden importierte PDF-Seiten mit ihren Vorschauen gedruckt. Frei wählbare Bibliotheksordner, dateibasierte Konflikterkennung, lokale Versionssicherungen und das Zusammensetzen von Original-PDF-Seiten verwenden die Desktopdienste der macOS-Fassung.

Unter `tests/` liegen auch die automatisierten Entwicklertests. Sie verwenden unter anderem Node, Electron, Playwright, Poppler und FFmpeg. Der oben beschriebene Start und die Paketprüfung funktionieren ohne diese Entwicklungswerkzeuge.

Der allgemeine Browser-Build zeigt Anwendungen aus einer Desktopbibliothek über ihre statische Ersatzdarstellung. Der getrennte SCORM-Pilot bringt seine eigene interaktive Kontrastaufgabe und die Live-Oberfläche mit. Import, Aktualisierung und Isolation beliebiger lokaler Web-Builds gehören zum Electron-Adapter.

## Runde 07

Der Desktopimport großer Audio- und Videodateien benötigt die native Ressourcenverwaltung. Der SCORM-Pilot liefert seine eigenen Audio- und Videodateien mit. Tabellen und Verbindungen verwenden im Browser dieselbe Darstellung und Objektbearbeitung wie auf dem Mac.

## Diagramme und Bildzuschnitt ab 0.9

Die Browserfassung zeichnet Diagramme mit derselben lokalen SVG-Komponente wie die Mac-App. Folientabellen und Diagramme können auch ohne Netzverbindung erstellt und gemeinsam weiterbearbeitet werden. Die Schaltfläche mit Diagrammsymbol und Plus erscheint an der aktiven Tabelle. Die native Materialbibliothek und der Finder-Alias gehören zur Mac-Fassung.
