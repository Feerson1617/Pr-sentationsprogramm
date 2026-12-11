# FolioTest und geprüfte Freigaben

Die reguläre Folio.app bleibt unter release/Folio-darwin-arm64/Folio.app mit dem bisherigen Bundle-Identifier de.folio.unterricht und ihrem bisherigen Profil. FolioTest.app hat einen separaten Bundle-Identifier de.folio.unterricht.test, einen eigenen Startpunkt und ein dauerhaftes, getrenntes Profil unter ~/Library/Application Support/FolioTest-Profil. Der Materialordner liegt ausschließlich darin. Eine fremde Materialbibliothek kann aus FolioTest nicht als aktive Bibliothek ausgewählt werden. Für reale Inhalte einzelne .folio-Dateien als Kopien importieren. Bibliothekswechsel und vollständige Bibliothekswiederherstellung sind in dieser Testvariante absichtlich gesperrt.

## Einmalige Einrichtung auf dem Mac

Die Einrichtung verwendet natives Node 22.12 oder neuer, die Xcode Command Line Tools und den erreichbaren GitHub-Branch. Im bestehenden lokalen Folio-Checkout ausführen. Der erste Parameter nach `setup` ist der reguläre Checkout mit dem festen Installationspfad.

    git fetch origin test/folio
    git worktree add --detach /tmp/folio-updater-setup FETCH_HEAD
    node /tmp/folio-updater-setup/scripts/folio-updater.mjs setup "$PWD"
    git worktree remove /tmp/folio-updater-setup

Der temporäre Zielpfad muss frei sein. Die Einrichtung legt zwei .command-Dateien auf dem Desktop an, installiert aber noch keine App. Die Original-Working-Copy bleibt unverändert. Ein erneuter Setup-Lauf aktualisiert nur eindeutig eigene Startdateien. Node-Pfad und Repository-Pfad werden lokal gespeichert. Das Werkzeug selbst wird nicht ungefragt mit jedem Teststand ersetzt.

## Testen und freigeben

- FolioTest aktualisieren: lädt den Stand test/folio, baut den exakten Commit in einem getrennten Git-Worktree, führt Build, aktuelle Tests und neue Sicherheitsprüfungen durch, erstellt und prüft das signierte ARM64-Bundle und installiert es unter release/FolioTest-darwin-arm64/FolioTest.app. Das Desktop-Alias heißt FolioTest.
- Alle Änderungen an test/folio bleiben vom regulären Entwicklungsbranch getrennt. Vor einem Update die betreffende App beenden. Bei einer fehlgeschlagenen Prüfung bleibt die bisherige App bestehen.
- Nach ausdrücklicher Abnahme wird der exakt getestete Commit als freigabe/folio bereitgestellt. Dieser Branch existiert vor der ersten Freigabe bewusst nicht. Der Freigabe-Updater vergleicht den freigegebenen Commit mit der Kennung des lokal installierten und signaturgeprüften Testbundles. Erst nach Eingabe von FREIGEBEN baut er denselben Quellcommit erneut als reguläre Folio.app. Die Test-App wird nicht umbenannt.
- Der normale Zielpfad und der Alias Folio – Entwicklung bleiben erhalten. Die bestehenden Produktivdaten werden vom Installer nicht geöffnet oder kopiert. Ein App-Update ist kein Material-Backup.
- Vor einem Austausch reserviert der Updater Platz für das bisherige Bundle unter `release/Folio-Rueckfall`. Ein belegter Rückfallpfad bricht den Vorgang vor dem Austausch ab. Schlägt die Ablage oder die Veröffentlichung des Alias fehl, setzt der native Installer das bisherige Bundle zurück. Sie sind nur App-Sicherungen, keine Sicherungen der Materialbibliothek. Einen Rückwechsel erst nach Prüfung der Datenformatkompatibilität und separater Sicherung der Materialbibliothek vornehmen.
- Ein abgebrochener Build hinterlässt gegebenenfalls einen Diagnoseordner. Bei einem harten Prozessabbruch kann update.lock zurückbleiben. Erst wenn sicher kein Update mehr läuft, darf der leere Sperrordner unter ~/Library/Application Support/Folio-Aktualisierung entfernt werden.
- Jeder Doppelklick schreibt sein eigenes Protokoll unter `~/Library/Application Support/Folio-Aktualisierung/Protokolle`. Terminal zeigt den Pfad und am Ende den Status an.
- Die Builds benötigen beim ersten Aufruf gegebenenfalls Internet für die gesperrten npm-Abhängigkeiten und Electron. Es wird keine Codex-Ausführung benötigt. Keine bestehenden node_modules werden gemeinsam benutzt. Lokale Arbeitsstände werden nicht zurückgesetzt.

## Native Abnahme

Auf dem MacBook Air M1 wurden die getrennten Profile und Bibliotheken mit zwei gleichzeitig laufenden Bundles geprüft. Die Live-Seitenleiste lag in beiden geprüften Fenstergrößen unten rechts oberhalb der Navigation. Die Installationsprobe prüfte Commit-Kennung, Signatur, belegte Pfade, eine laufende App und die Wiederherstellung des bisherigen Bundles bei einer fehlgeschlagenen Alias-Veröffentlichung.

Für eine Wiederholung mit signierten App-Bundles und temporären Profildaten stehen `tests/updater-desktop.mjs <FolioTest.app> <Folio.app> [Bildschirmfoto]` und `tests/updater-install.mjs <FolioTest.app> <nativer Installer>` bereit. Mit `swiftc scripts/install-channel.swift -o /tmp/folio-install-channel` lässt sich der Installer für die zweite Probe bauen. Die Profilprobe startet nur eine Kopie des regulären Bundles und verwendet ein eigens angelegtes Profil. Eine Produktivfreigabe erfordert einen eigenen Auftrag.
