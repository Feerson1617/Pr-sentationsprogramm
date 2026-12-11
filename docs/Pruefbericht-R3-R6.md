# Direkte Vorprüfung R3–R6 – 11.12.2026

Die vorbereiteten Quellstände wurden ohne Änderungen an der regulären Folio-Version überprüft. Die lokale Linux-Umgebung besitzt Node 22.16 und TypeScript 5.8.3, aber keinen macOS-Runner und keinen Netzwerkzugriff für das Klonen oder Installieren des vollständigen Projekts.

Aus GitHub übernommene reine Module, Testdateien und authentische Testfixtures wurden vor der Ausführung gegen ihre Git-Blob-SHAs verglichen. Für die lokale Node-Ausführung wurden nur in separaten Kopien die Importpfade um .ts ergänzt.

- R3: Verdecklogik für alle 11 Elementtypen, gemeinsames Aufdecken, ausgeblendete Elemente und Einblendstufen mit direktem Node-Test geprüft. Die zusätzliche Sichtbarkeitsprüfung für Live-Gruppengeometrie sichert gegen unbeabsichtigtes Verschieben ab; sieben Fälle separat bestanden.
- R4: drei Tests des MysteryBoard-Formatlesers ausgeführt. Die Prüfsummenprüfung erkannte beschädigte Daten; ein Test scheiterte zunächst an der Groß-/Kleinschreibung des Meldungstextes. Beide relevanten Fehlermeldungen wurden klar und einheitlich formuliert, ohne die Prüfbedingungen oder Testassertions abzuschwächen. Alle drei Tests anschließend bestanden.
- R5a: drei Tests zur Arbeitsblattzerlegung und PDF-Textblockgruppierung bestanden.
- R5b: zwei Tests des ZIP-Parsers mit authentischer DOCX-Datei und beschädigten Archiven bestanden.
- R6: Test zur Unterscheidung und Sortierung von PDF-Ordnerarchiven bestanden.
- TypeScript-Prüfung der eigenständigen Module mystery-format, worksheet-layout und bounded-zip bestanden.

Nicht geprüft sind damit der vollständige TypeScript-/Vite-Build, die komplette Testsuite und die native macOS-App samt Bedienung. Dafür bleibt die separate native Prüfkette verbindlich. Der direkte native Goodnotes-Import und eine OCR/Handschrifterkennung sind nicht implementiert.
