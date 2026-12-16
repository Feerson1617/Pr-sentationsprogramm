# Folio im Browser auf dem iPad

Technischer Versuch vom 16. Dezember 2026 auf Grundlage des separat gesicherten Mac-Kandidaten `cb4fc982`. Die Datei COMMIT.txt im SCORM-Paket kennzeichnet den exakten Webstand. Der Versuch enthält einen echten Editor und die Live-Ansicht. Er dient der Prüfung mit neutralem Material. Die reguläre Mac-App enthält diesen Einstieg nicht.

## Was bereits gemeinsam funktioniert

Der Einstieg in `src/main.tsx` lädt denselben Editor, dasselbe Dokumentmodell mit Versionsprüfung, die Methoden, Bildschirmtastatur, Vorlagenstruktur, Zwischenstände und Folienansicht. Die Wippe ist eine normale Folio-Methode. Im Versuch kann man etwa eine dritte Karte erstellen, auf die Pro-Seite ziehen und die Folie präsentieren. Ein im Live-Modus geänderter Stand ist zunächst flüchtig. Für den Nachweis der Rückübertragung im Editor bearbeiten.

Ein explizites Merkmal in der Startseite des Testpakets wählt die Sitzung im Arbeitsspeicher. URL-Parameter allein aktivieren sie nicht. Die Materialbibliothek und die Bildsammlung dieses Einstiegs sind flüchtig. Die gewöhnliche Browserfassung verwendet für ihren Bestand IndexedDB. Der ältere SCORM-Pilot öffnet eine vorbereitete Stunde. Beide bisherigen Einstiege bleiben getrennt erreichbar. Für den neuen Versuch wird kein zweites Dokumentformat eingeführt.

| Bereich | Wiederverwendung und Grenzen |
|---|---|
| Dateiaustausch | Dateiauswahl durch Antippen, anschließend File, Blob, UTF-8 und Prüfsummen. Eine aktualisierte Datei wird als Download angeboten. Das Original bleibt erhalten. Der Browser erhält keinen festen Finder-Pfad und keine Berechtigung für einen ganzen Ordner. |
| Dokumente | JSON-Dateien enthalten Bilder und PDF-Daten direkt. Bei externen Medien liest Folio die portable ZIP-Struktur mit project.json, revisions und blobs. Dokument- und Medienprüfung erfolgen vor der Übernahme. Die Webausgabe verwendet unkomprimierte ZIP-Einträge. Ihre Prüfsumme kann daher von der ursprünglichen Mac-Datei abweichen. |
| Medien | Der Leser prüft die CRC der Einträge sowie SHA-256 für Manifeste und Ressourcen. Er berücksichtigt die Verweise in Zwischenständen und lehnt unvollständige Pakete auch bei bereits geöffneten Medien ab. Ton und Video erhalten lokale Objekt-URLs. Ihre Wiedergabe hängt vom Browser und den Codecs ab. Eingebettete Anwendungen bleiben als Daten erhalten. Ihr Code wird im Versuch nicht geladen. |
| Desktop | Electron-Hauptprozess, Preload und IPC vermitteln Finder, Versionsarchiv, dauerhafte Materialablage, atomare Veröffentlichung, Notsicherung, native Dateidialoge, HEIF-Konvertierung, OCR, Kamera, Referentenfenster, Druck und kontrollierte Ausführung von Anwendungen. Diese Dienste und die Node-Dateioperationen in desktop sind keine Web-APIs. |
| LMS | Das Manifest enthält einen SCORM-1.2-Einstieg. Die bestehende Schnittstelle sucht die API im Fensterverbund, ruft LMSInitialize und beim regulären Verlassen LMSFinish auf. Es werden weder Präsentationen noch Lernstände oder Bewertungen an das LMS übergeben. Erscheint der Editor, beweist das allein noch keinen erfolgreichen API-Aufruf. Bei blockierter API kann er auch ohne LMS starten. |

## Grenzen des Versuchs

HD-Bilder, PDF-Quellen und die entpackte Präsentation können gleichzeitig im Arbeitsspeicher liegen. 35.000.000 Byte pro Ein- oder Ausgabedatei, maximal 1.200 ZIP-Einträge, 24.000.000 Byte je Eintrag und 80.000.000 Byte insgesamt entpackt sind technische Schranken des Versuchs. Eine besonders hohe Kompressionsrate wird begrenzt. Die Ressourcensammlung für portable Medien ist pro Sitzung auf 80.000.000 Byte begrenzt. Diese Schranken sind keine Messung des iPad-Speichers. Mehrere JSON-Dateien, dekodierte Bilder, Bearbeitungsverlauf und Downloads beanspruchen zusätzlich Platz. Große Änderungen können zu einer Datei führen, die für den Versuch zu groß ist. Dann die Sitzung offen lassen und die hinzugefügten großen Inhalte zurücknehmen.

Vorausgesetzt sind ein sicherer Browserkontext, JavaScript-Module, Web Crypto, ein funktionierender ZIP-Dekompressor für komprimierte Eingaben, PDF.js mit lokalem Worker, Datei- und Downloadrechte im LMS-Fenster. Das Testpaket bringt die Anwendungsdateien selbst mit. Beim App-Wechsel oder Schließen kann die Sitzung verloren gehen. Vorher sichern und die Datei in der Dateien-App prüfen. Bei blockiertem Download die Originaldatei aufbewahren. Keine echten Unterrichts- oder Schülerdaten für den Pilotversuch verwenden.

## Prüfung und Ausblick

Die automatisierte Prüfung entpackt das echte ZIP, gleicht Manifest und Ressourcen ab und startet es im lokalen LMS-Prüfrahmen. Sie prüft den Import über die Dateiauswahl, eine echte Methodenänderung, Hoch- und Querformat, Live-Ansicht, neue Präsentation, Fehlerfall, Export und erneutes Öffnen nach Beenden des Browserprozesses. Nach erneutem Export werden die SHA-256-Werte verglichen. Die lokale WebKit-Prüfung läuft auf macOS. Weder der Dateianbieter von iPadOS noch dessen Bildschirmtastatur und Speicherverwaltung sind darin enthalten.

**Einschätzung**  Eine gemeinsame Anwendung mit zwei Auslieferungswegen ist für die geprüften Abläufe technisch plausibel. Das entscheidende offene Kriterium ist die erneute Verwendung einer exportierten Datei aus dem tatsächlichen itslearning-Fenster auf dem privaten iPad. Ohne diese Bestätigung bleibt die Mac-Fassung das Unterrichtswerkzeug.

1. Zunächst auf dem iPad mit beiden neutralen Beispielen und einem Neustart nachweisen, dass Dateiauswahl, Download und Wiederöffnung gelingen. Einen Rückimport auf dem Mac durchführen. Bei blockiertem Start dieselben statischen Dateien unter einer genehmigten HTTPS-Adresse in Safari vergleichen. Dazu braucht es keine weitere Anwendung.
2. Erst nach bestandener Geräteprüfung die Eingabepfade mit Finger, Pencil, iPad-Tastatur und externem Bildschirm prüfen. Die Darstellung verdichteter Werkzeuge, die Eingabe in Hochformat und den Wiederanlauf nach Unterbrechung messen. Die Bedienschritte für Dateiablage und Rückkehr dokumentieren.
3. Anschließend den verfügbaren Speicher mit typischen Präsentationen messen, früher vor großen Importen warnen und die Zahl gleichzeitig dekodierter Medien begrenzen. Einen verlässlichen lokalen Sicherungsweg und Versionskonflikte mit Kopien prüfen.
4. Zum Schluss pro nativem Dienst eine Entscheidung treffen. Zuerst Medien, PDF und Vorlagen testen. Anwendungen erst mit nachgewiesener Isolation und Freigabe behandeln. Eine gemeinsame Bibliotheksstruktur kann auf demselben Modell aufbauen. Gleichzeitige Bearbeitung und ein eigener Cloud-Dienst sind nicht vorgesehen.

## Nachvollziehen

Nach dem regulären Build erstellt der folgende Ablauf den separaten Versuch. Die Prüfungen benötigen die jeweils bereitgestellte Browserlaufzeit. Für die Kombination mit dem großen PDF muss die angegebene Datei neu angelegt werden können.

```sh
npm run build
node --import tsx scripts/web-examples.mjs evidence/Webtest
python3 scripts/scorm-pilot.py evidence/Webtest --web-test
export FOLIO_LOAD_PDF="$PWD/evidence/Webtest/Last.folio"
node --import tsx tests/ci-pdf.mjs "$FOLIO_LOAD_PDF"
node --import tsx tests/web-trial.mjs evidence/Webtest/Folio_Web_SCORM12_*.zip evidence/Webtest evidence/Pruefung-Chromium chromium
node --import tsx tests/web-trial.mjs evidence/Webtest/Folio_Web_SCORM12_*.zip evidence/Webtest evidence/Pruefung-WebKit webkit
```
