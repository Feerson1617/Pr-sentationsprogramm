# Folio lokal weiterentwickeln

## Bedienung

Die verbindliche Usability-Maxime für alle Entwicklungsrunden ist maximale Flexibilität bei minimalem Bedienungsaufwand. Neue oder geänderte Abläufe mit möglichst wenigen Klicks, kurzen Mauswegen und ohne unnötige Menüwechsel gestalten. Direkte Manipulation, sinnvolle Standardwerte, Kontextbedienung, gemeinsame Tastaturkürzel, sofortige visuelle Rückmeldung und Undo bevorzugen. Häufige Abläufe im tatsächlich laufenden Programm prüfen. Für alle Elementtypen die gemeinsame kompakte Eigenschaftenseitenleiste verwenden. Geometrie auf der Folie bearbeiten, Auswahlbefehle im Objektkontextmenü halten und die Unterrichtseigenschaften ohne Untermenü anbieten.

## Test- und Freigabekanal

Auf `test/folio` in kleinen, nachvollziehbaren Runden arbeiten. Nach jedem Push den automatischen GitHub-macOS-Build und die nativen Prüfungen kontrollieren. Erst nach bestandener Runde und vollständigem Release-Asset den direkten FolioTest-ZIP-Download mit Commitkennung bereitstellen. Kein automatischer Wechsel zu `freigabe/folio` oder Produktivinstallation ohne ausdrückliche Zustimmung. Der lokale Updater bleibt Rückfalllösung. Die Bibliothek und die Einstellungen der Testversion liegen in ihrem eigenen Profil. Für die reguläre Folio.app gilt die commitgebundene Freigabe aus [Test und Freigabe](docs/Test-und-Freigabe.md). Eine Produktivfreigabe erfordert ausdrückliche Zustimmung.

## Reguläre Entwicklungsfassung auf diesem Mac

Die geprüfte native Entwicklungsfassung mit `npm run mac:entwicklung` am festen Ort `release/Folio-darwin-arm64/Folio.app` bereitstellen. Der Befehl erzeugt bzw. aktualisiert auf dem Mac-Desktop den Finder-Alias **Folio – Entwicklung**. Der Bundle-Identifier und die Profilzuordnung bleiben erhalten. Persönliche Materialbibliothek und Einstellungen bei Aktualisierungen unangetastet lassen. Für Tests isolierte Profile und Testbibliotheken verwenden. Den startfähigen Lieferstand und die Aliasauflösung prüfen. Der Entwicklungsbranch heißt `entwicklung/live-praesentation`.
