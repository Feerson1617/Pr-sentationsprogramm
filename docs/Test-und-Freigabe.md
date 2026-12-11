# FolioTest und geprüfte Freigaben (Entwurf zur nativen Abnahme)

Die reguläre Folio.app bleibt unter release/Folio-darwin-arm64/Folio.app mit dem bisherigen Bundle-Identifier de.folio.unterricht und ihrem bisherigen Profil. FolioTest.app hat einen separaten Bundle-Identifier de.folio.unterricht.test, einen eigenen Startpunkt und ein dauerhaftes, getrenntes Profil unter ~/Library/Application Support/FolioTest-Profil. Der Materialordner liegt ausschließlich darin. Eine fremde Materialbibliothek kann aus FolioTest nicht als aktive Bibliothek ausgewählt werden. Für reale Inhalte einzelne .folio-Dateien als Kopien importieren. Bibliothekswechsel und vollständige Bibliothekswiederherstellung sind in dieser Testvariante absichtlich gesperrt.

## Einmalige Einrichtung auf dem Mac

Vor dem ersten produktiven Einsatz die native Abnahme durchführen. Im bestehenden lokalen Folio-Checkout, mit nativem Node 22.12 oder neuer, Xcode Command Line Tools und erreichbarem origin:

    git fetch origin test/folio
    git worktree add --detach /tmp/folio-updater-setup FETCH_HEAD
    node /tmp/folio-updater-setup/scripts/folio-updater.mjs setup "$PWD"
    git worktree remove /tmp/folio-updater-setup

Der temporäre Zielpfad darf vorher nicht existieren. Die Einrichtung legt zwei .command-Dateien auf dem Desktop an, installiert aber noch keine App. Die Original-Working-Copy bleibt unverändert. Ein erneuter Setup-Lauf aktualisiert nur eindeutig eigene Startdateien. Node-Pfad und Repository-Pfad werden lokal gespeichert. Das Werkzeug selbst wird nicht ungefragt mit jedem Teststand ersetzt.

## Testen und freigeben

- FolioTest aktualisieren: lädt den Stand test/folio, baut den exakten Commit in einem getrennten Git-Worktree, führt Build, aktuelle Tests und neue Sicherheitsprüfungen durch, erstellt und prüft das signierte ARM64-Bundle und installiert es unter release/FolioTest-darwin-arm64/FolioTest.app. Das Desktop-Alias heißt FolioTest.
- Alle Änderungen an test/folio bleiben vom regulären Entwicklungsbranch getrennt. Vor einem Update die betreffende App beenden. Bei einer fehlgeschlagenen Prüfung bleibt die bisherige App bestehen.
- Nach ausdrücklicher Abnahme wird der exakt getestete Commit als freigabe/folio bereitgestellt. Dieser Branch existiert vor der ersten Freigabe bewusst nicht. Der Freigabe-Updater vergleicht den freigegebenen Commit mit der Kennung des lokal installierten und signaturgeprüften Testbundles. Erst nach Eingabe von FREIGEBEN baut er denselben Quellcommit erneut als reguläre Folio.app. Die Test-App wird nicht umbenannt.
- Der normale Zielpfad und der Alias Folio – Entwicklung bleiben erhalten. Die bestehenden Produktivdaten werden vom Installer nicht geöffnet oder kopiert. Ein App-Update ist kein Material-Backup.
- Vorherige Bundles bleiben in release/Folio-Rueckfall erhalten. Sie sind nur App-Sicherungen, keine Sicherungen der Materialbibliothek. Einen Rückwechsel erst nach Prüfung der Datenformatkompatibilität und separater Sicherung der Materialbibliothek vornehmen.
- Ein abgebrochener Build hinterlässt gegebenenfalls einen Diagnoseordner. Bei einem harten Prozessabbruch kann update.lock zurückbleiben. Erst wenn sicher kein Update mehr läuft, darf der leere Sperrordner unter ~/Library/Application Support/Folio-Aktualisierung entfernt werden.
- Die Builds benötigen beim ersten Aufruf gegebenenfalls Internet für die gesperrten npm-Abhängigkeiten und Electron. Es wird keine Codex-Ausführung benötigt. Keine bestehenden node_modules werden gemeinsam benutzt. Lokale Arbeitsstände werden nicht zurückgesetzt.

## Offene native Abnahme

Dieses Konzept ist bis zur tatsächlichen Mac-Prüfung nicht freigegeben. Testweise nur mit synthetischen Materialien und getrenntem Profil starten. Identitäten, echte Materialpfade, gleichzeitiger Start, Alias, Signatur, exakte Commit-Kennung, Fehler- und Abbruchfälle, verweigerte Freigaben und Erhalt des alten Bundles prüfen. Native Tests der Produktivinstallation ausschließlich gegen Kopien und isolierte Testprofile durchführen. Keine Freigabe des regulären Bundles ohne ausdrückliche Zustimmung.
