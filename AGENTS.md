# Folio lokal weiterentwickeln

## Bedienung

Die verbindliche Usability-Maxime für alle Entwicklungsrunden ist maximale Flexibilität bei minimalem Bedienungsaufwand. Neue oder geänderte Abläufe mit möglichst wenigen Klicks, kurzen Mauswegen und ohne unnötige Menüwechsel gestalten. Direkte Manipulation, sinnvolle Standardwerte, Kontextbedienung, gemeinsame Tastaturkürzel, sofortige visuelle Rückmeldung und Undo bevorzugen. Häufige Abläufe im tatsächlich laufenden Programm prüfen. Für alle Elementtypen die gemeinsame kompakte Eigenschaftenseitenleiste verwenden. Geometrie auf der Folie bearbeiten, Auswahlbefehle im Objektkontextmenü halten und die Unterrichtseigenschaften ohne Untermenü anbieten.

## Pädagogische und schulische Qualität

Beurteile Erweiterungen nicht nach Funktionszahl, sondern nach Lernzeit, kognitiver Aktivierung, konstruktiver Unterstützung, selbstständigem Arbeiten und nachvollziehbaren Lernspuren. Werkzeuge dürfen keine fachlichen Entscheidungen erfinden oder Lernende öffentlich bewerten. Freiwillige Qualitäts- und Lesbarkeitshinweise dürfen den normalen Live-Start nicht blockieren. Fehler auf der Projektionsfläche dürfen keine vertraulichen Dateinamen/Pfade/Quelltexte enthalten; Schülermaterial zunächst flüchtig, Übernahme nur bewusst. Vor Veröffentlichung portable Schülerexporte einschließlich eingebetteter Ressourcen und Rückkehr-/Abbruchwege prüfen. Reale Geräte- und Datenschutzfreigaben nicht behaupten. Maßstab und Grenzen: [Qualitätsprüfung Unterricht](docs/Qualitaetspruefung-Unterricht.md).

## Aktueller begrenzter Qualitätsauftrag

Vorrang: bestehenden Unterricht-Plus-Gesamtstand stabilisieren, häufige Bedienwege und Laufzeiten messen, die freiwillige Unterrichtsbereitschaft mit konkreten Folien-/Elementzielen verbessern, Belastungs- und Sicherheitsprüfungen ergänzen. Einzige neue Funktion dieses Auftrags: optionale individuelle Timerbeschriftung unter der Uhr und klare Farbauswahl. Lernspuren, didaktische Vorlagen, neue Hilfssysteme und weitere Widgets werden zurückgestellt. Bestehende Bedienung und Datenformate möglichst erhalten. Bei einem Fehler keine reguläre Freigabe.

## Eine reguläre Folio-Version

Auf ausdrücklichen Auftrag des Nutzers gibt es nur noch die reguläre Folio.app als Lieferprodukt. Keine weiteren FolioTest-Veröffentlichungen, keine geplanten Entwicklungsdurchläufe. Entwickle nachvollziehbare Commits in einem Vorbereitungszweig und prüfe sie mit GitHub Actions. Baue und prüfe das reguläre Apple-Silicon-Bundle in einem isolierten CI-Profil mit separater Materialbibliothek; veröffentliche nur einen vollständig geprüften Release-ZIP mit SHA256. Aktualisiere freigabe/folio erst nach erfolgreicher Prüfung und vollständigem Download, niemals per Force-Push. Eine Produktivveröffentlichung erfordert ausdrückliche Zustimmung; für den Gesamtstand R1–R6 liegt sie vor. Vorhandene Bibliotheken, Profile und historische Releases nicht löschen. Die Installation auf dem persönlichen Mac bleibt ein eigener Vorgang.

## Reguläre Entwicklungsfassung auf diesem Mac

Die geprüfte native Entwicklungsfassung mit `npm run mac:entwicklung` am festen Ort `release/Folio-darwin-arm64/Folio.app` bereitstellen. Der Befehl erzeugt bzw. aktualisiert auf dem Mac-Desktop den Finder-Alias **Folio – Entwicklung**. Der Bundle-Identifier und die Profilzuordnung bleiben erhalten. Persönliche Materialbibliothek und Einstellungen bei Aktualisierungen unangetastet lassen. Für Tests isolierte Profile und Testbibliotheken verwenden. Den startfähigen Lieferstand und die Aliasauflösung prüfen. Der Entwicklungsbranch heißt `entwicklung/live-praesentation`.

Der allgemeine SCORM-Export (Paket H) ist bis zu einer nachweislich funktionierenden LMS-Interaktion zurückgestellt. Keine Nutzeroberfläche, keine native Export-IPC in der regulären Version. Experimentelle ZIP-/Modelltests und der getrennte vorhandene Pilot bleiben erhalten. Nicht durch Überspringen eines Tests als geprüft ausgeben.

Live-Modus: keine Eigenschaften-Seitenleiste, Einfügen bleibt Einfügen. Timername, -farbe und Signalton ausschließlich über die kompakte Objekt-Plus-Einstellung; Zeit direkt an der Uhr. Verzweigungen und Messwerte mit minimalem Bedienweg; Einheiten niemals ohne fachlich korrekte Umrechnung mischen. Die reguläre Freigabe vom 12.12.2026 (ae110698) bleibt bis zu einer vollständig geprüften Nachkorrektur verfügbar.

## Konsolidierungsrevision (12.12.2026)

Der neue vom Nutzer ausdrücklich beauftragte begrenzte Revisionsumfang ist auf `revision/folio-konsolidierung-chatgpt` umgesetzt bzw. zur nativen Fertigstellung vorbereitet. Die verbindliche Übergabe samt offenen Aufgaben und Prüfbedingungen steht in [docs/Revision-Konsolidierung.md](docs/Revision-Konsolidierung.md). Die Freigabe-, Datenschutz-, Datenbestands- und SCORM-Regeln oben gelten unverändert; die ältere Beschränkung auf eine einzige neue Timerbeschriftung gehört zum vorherigen Qualitätsauftrag. Keine zusätzlichen Funktionen außerhalb der Konsolidierung.

## Zweiter Feinschliff (12.12.2026)

Der vom Nutzer beauftragte Feinschliff A–F liegt auf `revision/folio-feinschliff-chatgpt` und baut auf 119db317 auf. Verbindliche Übergabe: [docs/Revision-Feinschliff.md](docs/Revision-Feinschliff.md). Native Fertigstellung und Abnahme bleiben erforderlich. Die reguläre Freigabe, alte Entwicklungsstände, persönliche Daten sowie alle obigen Sicherheits-, Usability- und SCORM-Regeln bleiben geschützt. Keine Veröffentlichung oder Zusammenführung ohne gesonderte Zustimmung.

## Dritte Revision: Unterrichtswerkzeuge (12.12.2026)

Der ausdrücklich beauftragte neue Umfang einschließlich Wertequadrat und Bedienrevision liegt auf `revision/folio-unterrichtswerkzeuge-chatgpt`, auf Basis des nativ geprüften d28aaaec. Maßgebliche Übergabe: [docs/Revision-Unterrichtswerkzeuge.md](docs/Revision-Unterrichtswerkzeuge.md). Die älteren Begrenzungen des Funktionsumfangs gelten für diese ausdrücklich genehmigten Änderungen nicht; alle Sicherheits-, Datenbestands-, SCORM- und Freigabegrenzen gelten unverändert. Keine Veröffentlichung oder Zusammenführung ohne gesonderte Zustimmung.

## Vierte Revision: Methodenkoffer und fachliche Nachkorrektur (12.12.2026)

Der ausdrücklich genehmigte, begrenzte Auftrag baut auf 89b4b2ce auf und wird auf `revision/folio-methodenkoffer-chatgpt` fortgesetzt. Verbindlich sind [docs/Revision-Methodenkoffer.md](docs/Revision-Methodenkoffer.md) und die Entwicklungsliste [docs/Methodenkoffer.md](docs/Methodenkoffer.md). Der Methodenkoffer ist fachübergreifend, zunächst ausschließlich mit Wertequadrat. Tabellen, Diagramme und allgemeine Tafelwerkzeuge bleiben direkt bzw. in ihren bisherigen Kategorien erreichbar. Weitere Methoden nur nach gesondertem didaktischen Konzept und Nutzerauftrag. Die vorherigen Freigaben, persönlichen Daten und Sicherheits-/SCORM-Grenzen bleiben unverändert. Kein Merge oder Release ohne gesonderte Zustimmung.
