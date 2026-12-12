# Lokal auf dem Mac weiterentwickeln

## Abnahme der Nachkorrektur 0.9.5

`npm test` umfasst die Fälle für ausstehende Koordinaten in `tests/runde095.test.ts`. Die native Bedienprüfung läuft mit `node --import tsx tests/runde095-desktop.mjs release/Folio-darwin-arm64/Folio.app nachher`. Sie verwendet eine temporäre Testbibliothek und benötigt FFmpeg für die Fensteraufnahme. Das Argument `vorher` reproduziert die frühere Vertauschung gegen die gesicherte App von `b86881d3`. Bildschirmbilder und Bedienfilm liegen unter `evidence/runde095` oder dem in `FOLIO_EVIDENCE_ROOT` gesetzten Ziel.

## Abnahme der Nachkorrektur 0.9.4

`npm test` umfasst die Rollenvergleiche in `tests/runde094.test.ts`. Die Tests variieren Daten, Überschriften, Spaltenpositionen und Diagrammtyp zusammen. Für das tatsächliche Programm auf diesem Mac dient `node --import tsx tests/runde094-desktop.mjs release/Folio-darwin-arm64/Folio.app nachher`. Der Lauf legt ein temporäres Profil und eine Unterrichtsbibliothek an. Er liest die erzeugte Grafik, misst die X-Abstände und prüft das exportierte PDF mit PyMuPDF. Für die Aufzeichnung wird FFmpeg benötigt. `FOLIO_EVIDENCE_ROOT` legt bei Bedarf den Ausgabeordner fest. Mit dem Argument `vorher` lassen sich beide Ausgangsfehler gegen die gesicherte App von `46c82bd1` prüfen.

Die Originaltests aus `Folio_Unabhaengige_Pruefnachweise_46c82bd1.zip` separat auswerten. Drei alte Diagnosen erwarten belegte Fehler früherer Versionen. Vorher- und Nachher-Protokolle, Grafik und Film liegen im Sichtprüfungsarchiv.

## Abnahme der Nachkorrektur 0.9.3

`node --import tsx tests/runde093-desktop.mjs <App-Bundle> nachher` prüft die tatsächliche Diagrammbedienung, die Wiederherstellung und den PDF-Export. Für die Aufzeichnung und den PDF-Textvergleich müssen FFmpeg und Python mit PyMuPDF im Suchpfad stehen. `node --import tsx tests/runde093-vollbild.mjs <App-Bundle> nachher` hält im separaten Electron-Testprozess die Antwort nach dem tatsächlich ausgeführten Fensterwechsel zurück. Der native Adapter bleibt für die Änderung des Fensterzustands zuständig. Beide Skripte legen eigene Profile und Bibliotheken an und schreiben ihre Protokolle bzw. Aufnahmen unter `evidence/runde093`. Das Argument `vorher` dient der Reproduktion gegen 0.9.2.

## Die Abnahme von 0.9.2 wiederholen

`npm test` deckt die Modell- und Dateiprüfungen ab. Nach `npm run mac:entwicklung` verwenden die Prüfungen `tests/runde092-desktop.mjs`, `tests/runde092-abbruch.mjs` und `tests/runde092-last.mjs` den Bundle-Pfad als erstes Argument. Die TypeScript-basierten Prüffälle mit `node --import tsx` starten. Der Lastversuch verwendet das synthetische PDF-Projekt aus `evidence/runde08/material/material-1.folio`. In `evidence/runde092` liegen Fensteraufnahmen, Zeitreihen und getrennte Protokolle. Für den optischen macOS-Hinweis prüft `tests/runde092-tooltips.mjs` ausschließlich Fenster des gestarteten Testprozesses. Optional lässt sich als zweites Argument eine einzelne Buttonbeschriftung angeben.

Die nativen Tests legen temporäre Profile und Materialordner an. Für den SCORM-Pilot wählt `FOLIO_SCORM_APP` das zu testende Bundle. Die Testdatei läuft dann in einem getrennten Fenster derselben Folio.app an einem lokalen simulierten LMS.

Der Entwicklungsbranch heißt `entwicklung/live-praesentation`. Auf dem geprüften M1 laufen Node, Electron und das erzeugte Folio-Bundle als arm64. Die Produktions-App benötigt zur Laufzeit keine separat installierten Testwerkzeuge. Die vollständige Desktop-Abnahme nutzt zusätzlich Chromium, FFmpeg, Poppler, Python mit Pillow und PyMuPDF sowie libqrencode für den getrennten Mobilprototyp.

## Native Abnahme der Diagramme

Im lokalen Checkout führt `node --import tsx tests/runde091-desktop.mjs release/Folio-darwin-arm64/Folio.app nachher` durch Griffbedienung, Datenzuordnung, PDF und Bildzuschnitt. Für die Text- und Vektorprüfung muss der Python-Interpreter mit PyMuPDF im unten beschriebenen Suchpfad liegen. `node --import tsx tests/runde091-neustart.mjs release/Folio-darwin-arm64/Folio.app` öffnet einen gesicherten Messstand nach einem echten Neustart als Kopie. Beide Läufe richten eigene temporäre Materialordner und Profile ein. `npm test` deckt die zugehörigen Modellprüfungen ab.

## Bauen und starten

```sh
git status --short --branch
npm run build
npm test
npm start
npm run mac
open release/Folio-darwin-arm64/Folio.app
```

Der lokale Checkout hat die gesperrten npm-Abhängigkeiten bereits in `node_modules`. Ein neuer Checkout benötigt zunächst `npm ci`. Beim Aktualisieren von Electron oder Playwright auch deren Laufzeitversionen überprüfen.

## Erweiterte Tests mit den bereits vorhandenen Werkzeugen

Die folgenden Einstellungen gelten für diesen eingerichteten Checkout. Die Testwerkzeuge liegen außerhalb des Quellstands. Auf anderen Macs können gleichwertige lokal installierte Programme über PATH und CHROMIUM_PATH verwendet werden.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/evidence/.playwright"
export CHROMIUM_PATH="$(node -p 'require("playwright-core").chromium.executablePath()')"
export PATH="$PWD/evidence/.mac-test-tools/bin:$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/poppler/bin:$PATH"
export DYLD_FALLBACK_LIBRARY_PATH="$PWD/evidence/.mac-test-tools/lib${DYLD_FALLBACK_LIBRARY_PATH:+:$DYLD_FALLBACK_LIBRARY_PATH}"
npm run test:desktop
npm run test:medien
npm run test:medien-last
npm run test:fachelemente
FOLIO_TEST_TOUCH=1 npm run test:transformation
node tests/mobilkamera.mjs
python3 scripts/scorm-pilot.py release/pakete
npm run test:scorm -- "release/pakete/Folio_SCORM_Pilot_$(git rev-parse --short=8 HEAD).zip"
```

Der direkte Node-Aufruf für den Mobilprototyp erhält den Suchpfad für das lokal installierte libqrencode. Nach Änderungen an Rendererdateien vor den Desktop- und SCORM-Tests den Produktionsbuild erneuern. Der echte Kameratest ist getrennt von den automatisierten Tests und aktiviert nach ausdrücklicher Freigabe ausschließlich den gewählten eingebauten Eingang. Für normale Regressionen `npm run test:dokumentenkamera` mit synthetischer Kamera verwenden.

Die Geräteergebnisse und offenen physischen Prüfungen stehen im [Prüfbericht](Pruefbericht.md). Die vier Lieferarchive sind anhand ihrer vollständigen Commit-Kennung und der enthaltenen Laufzeitprotokolle zuzuordnen. Das Browserpaket besitzt zusätzlich ein SHA-256-Manifest für den gesamten Build.

## Fester Startpunkt für Entwicklungsrunden

Am Ende einer Entwicklungsrunde auf diesem Mac `npm run mac:entwicklung` ausführen. Das Skript baut die native arm64-App zunächst unter `release/.entwicklung-…`, prüft Signatur und Architektur und tauscht das Bundle am festen Pfad `release/Folio-darwin-arm64/Folio.app` aus. Eine noch laufende App an diesem Pfad muss vorher regulär geschlossen werden. Ein erfolgreicher Abschluss aktualisiert **Folio – Entwicklung** auf dem Desktop als echten Finder-Alias. Künftige Runden verwenden denselben Pfad und Aliasnamen. Eine dort bereits vorhandene fremde Datei wird nicht ersetzt.

Der Bundle-Identifier bleibt `de.folio.unterricht`. Materialordner, seine Auswahl in `material.json` und das Electron-Benutzerprofil liegen außerhalb des Bundles und werden vom Aktualisierungsskript nicht geöffnet. Die native Prüfung verwendet getrennte Testprofile. Für einen isolierten Wechseltest `node tests/mac-update.mjs ALTE.app NEUE.app` ausführen.

## Nachprüfung von 0.8.1

Nach dem Build liegen die folgenden isolierten Bedienungstests im Checkout. `ffmpeg` und PyMuPDF werden für Film und PDF-Nachweis über den lokalen Testwerkzeugpfad aufgerufen.

```sh
APP="$PWD/release/Folio-darwin-arm64/Folio.app"
node --import tsx tests/runde081-desktop.mjs "$APP" nachher
node --import tsx tests/formbeschriftung-desktop.mjs "$APP"
node --import tsx tests/bedienung081-desktop.mjs "$APP"
```

## Nachprüfung von 0.8.2

Mit dem lokalen Testwerkzeugpfad für PyMuPDF prüft folgender Lauf die Tastatursteuerung, Zellmaße, Vertikalausrichtung, Katalogminiatur und PDF-Ausgabe in einem temporären Profil.

```sh
node --import tsx tests/runde082-desktop.mjs "$PWD/release/Folio-darwin-arm64/Folio.app" nachher
```

Der gleiche Test mit dem archivierten Ausgangsbundle zu `08098d01` und dem Argument `vorher` reproduziert den Tastaturkonflikt und zeigt den früheren Überlaufhinweis in Live. Die Dateien unter `evidence/runde082` enthalten die jeweiligen Bildschirmbilder und Messwerte. Für den Weitergabetest das SCORM-Paket der aktuellen Commitkennung verwenden.
