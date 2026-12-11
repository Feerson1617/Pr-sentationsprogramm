# Eine reguläre Folio-Version und geprüfte Freigaben

Es wird nur die normale **Folio.app** für Apple Silicon bereitgestellt (Bundle-Identifier `de.folio.unterricht`). Die zweite, früher genutzte Test-App ist kein Lieferprodukt mehr und wird nicht für das Update benötigt. Alte Teststände und deren Bibliothek bleiben unangetastet; es findet keine automatische Übernahme von Testdaten statt.

## Download und Aktualisierung

1. Auf GitHub unter Releases den neuesten vollständig geprüften regulären Folio-Release öffnen. Er enthält `Folio-macOS-arm64.zip` und die zugehörige SHA256-Datei. Der Release verweist auf den geprüften Quellcommit.
2. ZIP und Prüfsumme herunterladen; bei Bedarf im Downloadordner mit `shasum -a 256 -c Folio-macOS-arm64.zip.sha256` prüfen.
3. Bestehende Folio.app beenden; die bisherige App und die reguläre Materialbibliothek getrennt sichern. Die entpackte neue Folio.app am bisherigen Ort einsetzen. Die bisherige Bundle-ID und das bisherige reguläre Profil bleiben gleich. Die persönlichen Bibliotheks- und Einstellungsdaten werden bei der Veröffentlichung nicht angefasst.
4. Ad-hoc-signierte, nicht Apple-notarisierte App: macOS kann beim ersten Start eine Sicherheitsbestätigung verlangen. Nur den überprüften Download verwenden.

Ein App-Download ersetzt keine Materialsicherung. Projekte mit neuen Element-Eigenschaften können von älteren Programmversionen abgelehnt werden; vor einem Rückwechsel Datenformatkompatibilität und Sicherung prüfen. Der ältere zweistufige lokale Test-/Freigabe-Updater ist historisch und für den direkten GitHub-Download nicht erforderlich.

## Interne Prüfungen

GitHub Actions kompiliert den exakten Gesamtstand, führt die vorhandenen Regressions- und Updater-Sicherheitstests aus, baut die reguläre ARM64-App, prüft Identität, Signatur, ZIP-Rückentpackung und nativen Start. Live-Bedienung und die neuen Importfunktionen werden im entpackten Bundle mit isolierten CI-Daten geprüft. Erst danach wird der reguläre Download veröffentlicht. Ein physisches Smartboard ist nicht Bestandteil der CI-Prüfung. Bei einem Fehler wird kein neuer regulärer Download freigegeben.

Es gibt keine automatische Installation und keine geplanten Programmierdurchläufe. Die vorherige reguläre Version bleibt als Rückfallstand in der Release-Historie.
