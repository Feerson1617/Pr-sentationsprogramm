# Folio lokal weiterentwickeln

## Bedienung

Die verbindliche Usability-Maxime für alle Entwicklungsrunden ist maximale Flexibilität bei minimalem Bedienungsaufwand. Neue oder geänderte Abläufe mit möglichst wenigen Klicks, kurzen Mauswegen und ohne unnötige Menüwechsel gestalten. Direkte Manipulation, sinnvolle Standardwerte, Kontextbedienung, gemeinsame Tastaturkürzel, sofortige visuelle Rückmeldung und Undo bevorzugen. Häufige Abläufe im tatsächlich laufenden Programm prüfen. Für alle Elementtypen die gemeinsame kompakte Eigenschaftenseitenleiste verwenden. Geometrie auf der Folie bearbeiten, Auswahlbefehle im Objektkontextmenü halten und die Unterrichtseigenschaften ohne Untermenü anbieten.

## Eine reguläre Folio-Version

Auf ausdrücklichen Auftrag des Nutzers gibt es nur noch die reguläre Folio.app als Lieferprodukt. Keine weiteren FolioTest-Veröffentlichungen, keine geplanten Entwicklungsdurchläufe. Entwickle nachvollziehbare Commits in einem Vorbereitungszweig und prüfe sie mit GitHub Actions. Baue und prüfe das reguläre Apple-Silicon-Bundle in einem isolierten CI-Profil mit separater Materialbibliothek; veröffentliche nur einen vollständig geprüften Release-ZIP mit SHA256. Aktualisiere freigabe/folio erst nach erfolgreicher Prüfung und vollständigem Download, niemals per Force-Push. Eine Produktivveröffentlichung erfordert ausdrückliche Zustimmung; für den Gesamtstand R1–R6 liegt sie vor. Vorhandene Bibliotheken, Profile und historische Releases nicht löschen. Die Installation auf dem persönlichen Mac bleibt ein eigener Vorgang.

## Reguläre Entwicklungsfassung auf diesem Mac

Die geprüfte native Entwicklungsfassung mit `npm run mac:entwicklung` am festen Ort `release/Folio-darwin-arm64/Folio.app` bereitstellen. Der Befehl erzeugt bzw. aktualisiert auf dem Mac-Desktop den Finder-Alias **Folio – Entwicklung**. Der Bundle-Identifier und die Profilzuordnung bleiben erhalten. Persönliche Materialbibliothek und Einstellungen bei Aktualisierungen unangetastet lassen. Für Tests isolierte Profile und Testbibliotheken verwenden. Den startfähigen Lieferstand und die Aliasauflösung prüfen. Der Entwicklungsbranch heißt `entwicklung/live-praesentation`.
