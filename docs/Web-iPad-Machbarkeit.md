# Folio im Browser auf dem iPad

Konsolidierung vom 17. Dezember 2026 mit der regulären Mac-Entwicklungsfassung `837fe51c` und dem Web-Versuch `f5767412`. Beide stammen von `cb4fc982` ab. Die Datei COMMIT.txt im SCORM-Paket kennzeichnet den exakten Webstand. Der Versuch enthält einen echten Editor und die Live-Ansicht. Er dient der Prüfung mit neutralem Material. Die reguläre Mac-App enthält diesen Einstieg nicht.

## Was bereits gemeinsam funktioniert

Der Einstieg in `src/main.tsx` lädt denselben Editor, dasselbe Dokumentmodell mit Versionsprüfung, die Methoden, Bildschirmtastatur, Vorlagenstruktur, Zwischenstände und Folienansicht. Die Wippe ist eine normale Folio-Methode. Im Versuch kann man etwa eine dritte Karte erstellen, auf die Pro-Seite ziehen und die Folie präsentieren. Ein im Live-Modus geänderter Stand ist zunächst flüchtig. Zum Beenden die Änderungen übernehmen oder eine Unterrichtsfassung anlegen. Im Editor anschließend **Datei sichern** antippen und die neue Datei in der Dateien-App prüfen. Die Auswahl im Abschlussdialog allein sichert keine Datei auf dem Gerät. Verwerfen lässt das zuletzt im Editor bearbeitete Dokument bestehen. Flüchtige Aufdeckzustände, gestartete Uhren und temporäre Unterrichtswerkzeuge gehören nicht zum exportierten Projekt.

Ein explizites Merkmal in der Startseite des Testpakets wählt die Sitzung im Arbeitsspeicher. URL-Parameter allein aktivieren sie nicht. Die Materialbibliothek und die Bildsammlung dieses Einstiegs sind flüchtig. Die gewöhnliche Browserfassung verwendet für ihren Bestand IndexedDB. Der ältere SCORM-Pilot öffnet eine vorbereitete Stunde. Beide bisherigen Einstiege bleiben getrennt erreichbar. Für den neuen Versuch wird kein zweites Dokumentformat eingeführt.

| Bereich | Wiederverwendung und Grenzen |
|---|---|
| Dateiaustausch | Dateiauswahl durch Antippen, anschließend File, Blob, UTF-8 und Prüfsummen. Eine aktualisierte Datei wird als Download angeboten. Das Original bleibt erhalten. Der Browser erhält keinen festen Finder-Pfad und keine Berechtigung für einen ganzen Ordner. |
| Dokumente | JSON-Dateien enthalten Bilder und PDF-Daten direkt. Bei externen Medien liest Folio die portable ZIP-Struktur mit project.json, revisions und blobs. Dokument- und Medienprüfung erfolgen vor der Übernahme. Die Webausgabe verwendet unkomprimierte ZIP-Einträge. Ihre Prüfsumme kann daher von der ursprünglichen Mac-Datei abweichen. |
| Medien | Der Leser prüft die CRC der Einträge sowie SHA-256 für Manifeste und Ressourcen. Er berücksichtigt die Verweise in Zwischenständen und lehnt unvollständige Pakete auch bei bereits geöffneten Medien ab. Ton und Video erhalten lokale Objekt-URLs. Ihre Wiedergabe hängt vom Browser und den Codecs ab. Eingebettete Anwendungen bleiben als Daten erhalten. Ihr Code wird im Versuch nicht geladen. |
| Desktop | Electron-Hauptprozess, Preload und IPC vermitteln Finder, Versionsarchiv, dauerhafte Materialablage, atomare Veröffentlichung, Notsicherung, native Dateidialoge, HEIF-Konvertierung, OCR, Kamera, Referentenfenster, Druck und kontrollierte Ausführung von Anwendungen. Diese Dienste und die Node-Dateioperationen in desktop sind keine Web-APIs. |
| LMS | Das Manifest enthält einen SCORM-1.2-Einstieg. Die bestehende Schnittstelle sucht die API im Fensterverbund, ruft LMSInitialize und beim regulären Verlassen LMSFinish auf. Es werden weder Präsentationen noch Lernstände oder Bewertungen an das LMS übergeben. Erscheint der Editor, beweist das allein noch keinen erfolgreichen API-Aufruf. Bei blockierter API kann er auch ohne LMS starten. |

## Abgleich der beiden Entwicklungszweige

Die drei Desktop-Commits ändern 16 Dateien, die drei Web-Commits 14. Bei fünf Dateien sind beide Seiten beteiligt. Die Übernahme erfolgt ausschließlich im Web-Zweig.

* `SlideView.tsx` übernimmt beim Loslassen die letzte mit gedrücktem Zeiger berechnete Vorschau. Die Trennung von Bewegung und Loslassen gilt auch für Gruppen und Skalierung. Die Regressionstests für Mac, Cloud-Wechsel und Zeigerabschluss sind übernommen.
* `BoardKeyboard.tsx` übernimmt die untere Startposition und das seitliche Freihalten tiefer Eingabefelder. Im Webversuch bleibt die WebKit-Ausnahme für das Berühren der Bildschirmtasten erhalten.
* `Library.tsx`, `storage.ts` und `style.css` enthalten die native Standortanzeige und die abgegrenzten Funktionen des Webversuchs. Der gemeinsame Stand enthält auch die Mac-Schnittstellen und deren Tests. Im Browser gibt es keinen Zugriff auf die native Bibliothek. Werkzeuge zum Speichern in iCloud erscheinen ausschließlich mit der Desktop-Schnittstelle.
* Die Prüfkonfiguration behält den separaten Test des Webpakets und die Mac-Prüfungen ihrer Zweige. Die Mac-Auslieferung stammt ausschließlich aus dem unveränderten Desktop-Zweig. Der Web-Einstieg, seine Dateifunktionen und die flüchtige Bildsammlung verbleiben im Web-Zweig.
* Dokumentmodell, Validator, Unterrichtsabschluss und native Ressourcenverwaltung stimmen überein. Ältere Dateien durchlaufen den vorhandenen Validator. Version 1 wird auf Version 2 angehoben. Projekt-ID und Inhalt bleiben bei der Übernahme erhalten. Eine Unterrichtskopie bekommt eine eigene ID. Beim Import eines bereits geöffneten Projekts vergibt Folio ebenfalls eine neue ID. Lokale Ablage- und Revisionsinformationen werden nicht als Präsentationsinhalt übernommen.

## Grenzen des Versuchs

HD-Bilder, PDF-Quellen und die entpackte Präsentation können gleichzeitig im Arbeitsspeicher liegen. 35.000.000 Byte pro Ein- oder Ausgabedatei, maximal 1.200 ZIP-Einträge, 24.000.000 Byte je Eintrag und 80.000.000 Byte insgesamt entpackt sind technische Schranken des Versuchs. Bei Einträgen über 1.000.000 Byte ist ein Größenverhältnis größer als 300 zu 1 unzulässig. Das entpackte Projekt muss auch unkomprimiert mit ZIP-Kopfzeilen in die Ausgabegrenze passen. Ein einzelnes Ressourcenverzeichnis darf höchstens 1.200 Einträge enthalten. Die Ressourcensammlung für portable Medien ist pro Sitzung auf 80.000.000 Byte begrenzt. Diese Schranken sind keine Messung des iPad-Speichers. Mehrere JSON-Dateien, dekodierte Bilder, Bearbeitungsverlauf und Downloads beanspruchen zusätzlich Platz. Große Änderungen können zu einer Datei führen, die für den Versuch zu groß ist. Dann die Sitzung offen lassen und die hinzugefügten großen Inhalte zurücknehmen.

Vorausgesetzt sind ein sicherer Browserkontext, JavaScript-Module, Web Crypto, ein funktionierender ZIP-Dekompressor für komprimierte Eingaben, PDF.js mit lokalem Worker, Datei- und Downloadrechte im LMS-Fenster. Das Testpaket bringt die Anwendungsdateien selbst mit. Beim App-Wechsel oder Schließen kann die Sitzung verloren gehen. Vorher sichern und die Datei in der Dateien-App prüfen. Bei blockiertem Download die Originaldatei aufbewahren. Keine echten Unterrichts- oder Schülerdaten für den Pilotversuch verwenden.

## Prüfung und Ausblick

Die automatisierte Prüfung entpackt das echte ZIP, gleicht Manifest und Ressourcen ab und startet es im lokalen LMS-Prüfrahmen. Sie prüft den Import über die Dateiauswahl, eine echte Methodenänderung, Hoch- und Querformat, alle drei Wege aus dem Live-Modus, die Position der Bildschirmtastatur, Verschieben und Skalieren mit abweichenden Endkoordinaten, neue Präsentation, Fehlerfall, Export und erneutes Öffnen nach Beenden des Browserprozesses. Nach erneutem Export werden die SHA-256-Werte verglichen. Die lokale WebKit-Prüfung läuft auf macOS. Weder der Dateianbieter von iPadOS noch dessen Bildschirmtastatur und Speicherverwaltung sind darin enthalten.

**Einschätzung**  Eine gemeinsame Anwendung mit zwei Auslieferungswegen ist für die geprüften Abläufe technisch plausibel. Das entscheidende offene Kriterium ist die erneute Verwendung einer exportierten Datei aus dem tatsächlichen itslearning-Fenster auf dem privaten iPad. Ohne diese Bestätigung bleibt die Mac-Fassung das Unterrichtswerkzeug.

1. Zunächst auf dem iPad mit den drei neutralen Beispielen und einem Neustart nachweisen, dass Dateiauswahl, Download und Wiederöffnung gelingen. Einen Rückimport auf dem Mac durchführen. Bei blockiertem Start dieselben statischen Dateien unter einer genehmigten HTTPS-Adresse in Safari vergleichen. Dazu braucht es keine weitere Anwendung.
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
