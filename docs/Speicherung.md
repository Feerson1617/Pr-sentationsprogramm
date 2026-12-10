# Materialbibliothek und Austausch

## Zugefügte Bilder und persönliche Farben

Die gewählte Bibliothek enthält bei Verwendung die Datei `.folio-sammlung.json` und Originalbilder unter `.folio-bilder`. Beim Kopieren der Bibliothek über den Finder auch die verborgenen Einträge mitnehmen. **Bibliothek sichern** nimmt die Sammlung automatisch mit und prüft die Kopie. Die Präsentation speichert eingefügte Bilder als eigene Ressourcen und kann sie unabhängig vom persönlichen Bildbestand wiedergeben. Farbänderungen in der Palette betreffen keine bestehenden Folien.

## Zwei Macs

Beim ersten Start verwendet Folio den Ordner `Folio-Materialbibliothek` unter „Dokumente“. Unter **Materialbibliothek → Bibliotheksordner und Sicherungen → Ordner wechseln** lässt sich ein beliebiger Materialordner auswählen. Ein leerer Ordner beginnt mit einer neuen Präsentation. Ein vorhandener Ordner wird geöffnet. Zum Umzug der vorhandenen Sammlung „Bibliothek sichern“ verwenden und anschließend den erzeugten Sicherungsordner öffnen. Die Ordnerauswahl allein kopiert keine Materialien.

Für iCloud Drive oder einen anderen Dateidienst auf beiden Macs denselben synchronisierten Ordner auswählen und vor dem Unterricht lokal laden. „Lokal gespeichert“ bestätigt den Abschluss des lokalen Schreibvorgangs. Die Übertragung übernimmt der Dateidienst. Bei externen Änderungen bietet die Kopfzeile „Dateiänderungen laden“ an. Ein laufender Vortrag behält seinen Stand bis zum Ende. Die Prüfung umfasst periodische Scans im Abstand von fünf Sekunden und einen Scan beim Fensterfokus. Der Cloud-Anbieter bestimmt, wann Änderungen im lokalen Dateisystem sichtbar werden.

## Dateien und Revisionen

Jede Präsentation ist eine selbstständige UTF-8-Datei mit Endung `.folio`. Portable JSON-Projekte der Version 1 werden gelesen und als Version 2 weiterverarbeitet. Dokument-, Folien-, Objekt-, Gruppen- und Medien-IDs bleiben bei der Migration erhalten. Einzelimporte erhalten ihre ursprüngliche Dokument-ID, solange im Ziel kein gleichnamiger Schlüssel belegt ist. Ein Duplikat oder eine Unterrichtsfassung bekommt eine neue Dokument-ID. Der explizite Export kennzeichnet die Inhaltsfassung durch SHA-256. Die Desktop-Bibliothek ergänzt Ordner, Favorit, Änderungszeit, Publikations-ID und den SHA-256 des beobachteten Vorgängerinhalts. Ordnernamen und Elternbeziehungen stehen in separaten `.folder.json`-Dateien. Miniaturen entstehen aus dem Projekt. Dateien dürfen innerhalb des Bibliotheksbaums verschoben werden. Die logische Ordnerzuordnung folgt den gespeicherten Ordner-IDs.

Jede Veröffentlichung erhält eine eigene Revisions-ID und einen Dateinamen mit Zufallskennung. Der Schreiber synchronisiert die temporäre Datei und den umbenannten Verzeichniseintrag. Ein neuer Stand bezieht sich auf die exakten Bytes des Vorgängers, seinen Dokumenttyp, seine Dokument-ID, seinen Zweig und seine Revisions-ID. Ein SHA-256-Wert bindet außerdem die Vorgängerbeziehung in diesen Bezug ein. Zu jeder Ablösung gehört ein kleiner strukturierter Beleg in `Revisionen`. Folio behält den unmittelbaren Vorgänger verwalteter Dateien und kann ältere Nutzdateien durch ihren Beleg ersetzen. Unverwaltete importierte Originaldateien bleiben erhalten.

Vor der Auswertung eines Nachfolgers prüft Folio das Projekt mit dem gewöhnlichen Importleser, decodiert Bilder und öffnet PDF-Quellen mit PDF.js. Nur eine lokal geprüfte Nutzdatei oder eine zugeordnete Löschrevision kann die Auswertung einer Revisionskette beginnen. Belege überbrücken fehlende Zwischendateien, wenn der Nachfolger ihren Inhalt bestätigt. Ein vorausgeeilter Beleg oder eine Lücke wird angezeigt. Fehlende Daten können durch einen verifizierten lokalen Projektstand überbrückt werden. Unlesbare Originale bleiben für die Bergung auf der Platte. Bei einem Konflikt zwischen Löschen und Bearbeiten bleibt die Bearbeitung mit einem ausdrücklichen Hinweis verfügbar.

Dokument-ID und ID der gerade geöffneten Fassung können bei einer Verzweigung voneinander abweichen. Die lokale Zuordnung in `Zweige` reserviert jede bereits vergebene ID. Neue Geschwister verdrängen eine angezeigte Fassung nicht. Weiterbearbeitung und Löschen beziehen sich auf die tatsächlich geöffnete Revision. Eine geprüfte Gesamtsicherung enthält die Zweigzuordnung als Startwert für ein frisches Profil. Während zwei Rechner getrennt arbeiten, können sie unterschiedliche Zweige als ihr bisheriges Original kennen. Ihre lokalen Zuordnungen bleiben bei der Zusammenführung erhalten. Projektinhalte und Favoriten gehören zu ihrer jeweiligen Fassung. Der letzte lokale Zugriff und die aktive Auswahl gehören zum Geräteprofil.

Pro Materialordner und Projektfassung hält das App-Profil bis zu zwölf vollständige Versionen unter `Sicherungen`. Eine Live-Sitzung merkt sich die bei Unterrichtsbeginn gelesene Revision. Folienwechsel und Timeränderungen schreiben einen kleinen Sitzungsstand mit Verweis auf das zugehörige lokale Sitzungsdokument. Eine Änderung am Dokument veröffentlicht zuerst seinen Inhalt und wechselt anschließend atomar den Verweis. Vorhandene ältere Sitzungen mit eingebettetem Dokument können wiederaufgenommen werden.

## Migration und Wiederherstellung

Vor der ersten Übernahme eines vorhandenen IndexedDB-Bestands schreibt Electron den vollständigen Ausgangsstand und die vorhandene vorherige Datenbanksicherung unter `Migration` im App-Profil. Der Import prüft Projekte getrennt. Lesbare Präsentationen bleiben verfügbar, fehlerhafte Einträge werden mit Namen gemeldet. Die Originaldaten bleiben im Profil erhalten. Die bereinigten Projekte und Ordnermetadaten werden in einem temporären Verzeichnis geschrieben, zurückgelesen und als gemeinsamer Importordner veröffentlicht. Der Importordner ist durch den Inhalt bestimmt. Eine unterbrochene erste Einrichtung kann bei erneutem Start fortgesetzt werden. Das Quellprofil sollte bis zur Prüfung der eigenen Unterrichtsmaterialien aufbewahrt werden.

Bestehende Dateien der Versionen 1 und 2 bleiben lesbar. Leere Belege aus Folio 0.2.0 sind Hinweise. Ein vorhandener gültiger Nachfolger kann weiterhin einen typ- und dokumentgleichen Vorgänger ersetzen. Die damals verwendete abgeleitete ID einer bearbeiteten Konfliktkopie wird anhand des ursprünglichen Dokuments und der exakten Vorgängerfassung überprüft. Bei der ersten Zuordnung eines vollständig alten Konfliktbestands übernimmt Folio die frühere Reihenfolge und schreibt die Zuordnung für die nächsten Starts fest.

Eine frühere Version lässt sich im Projektmenü als eigenständige Kopie öffnen. „Lokale Projektstände“ erreicht auch gelöschte Projekte. Für eine ganze Bibliothek stehen drei Ergebnisse zur Verfügung.

| Ergebnis | Bedeutung |
| --- | --- |
| Geprüfte Gesamtsicherung | Folio kopiert Dateien, Belege und Zweigzuordnungen in ein temporäres Ziel. Ein frisches Profil öffnet die Kopie mit dem regulären Projekt- und Bibliotheksleser. Medien, Ordnerbezüge und die sichtbaren Revisions-IDs müssen stimmen. Erst nach erneutem Vergleich mit der Quelle wird das Ziel veröffentlicht. Ein Dateiverzeichnis mit Prüfsummen hält den gesicherten Bestand fest. „Sicherung wiederherstellen“ erkennt damit auch nachträglich verlorene Dateien und prüft eine weitere unabhängige Kopie, bevor sie aktiviert wird. Bei älteren Sicherungen ohne Verzeichnis kann nur der noch vorhandene Bestand geprüft werden. |
| Gesonderte Bergung | „Beschädigte Originale bergen“ legt lesbare Unterlagen im geprüften Unterordner `Material` ab. Unter `Originale` stehen die beschädigten Dateien unverändert. `Bergungsbericht.json` ordnet ihre Prüfsummen den ursprünglichen Pfaden und Fehlern zu. |
| Unvollständige oder fehlgeschlagene Sicherung | Fehlende lokale Daten, unterbrochene Schreibvorgänge, notwendige Strukturreparaturen oder eine veränderte Quelle verhindern die Freigabe als Gesamtsicherung. Das vorherige Material bleibt verfügbar. Platzhalter zuerst beim Dateianbieter laden. |

Im Browser bleibt IndexedDB das Speichermedium. Desktop-Dateidialoge, Dateisynchronisierung, externe Projektstände und native PDF-Komposition sind an die Electron-Brücke gebunden. Die Offline-Browserprüfung nutzt denselben produktiven Renderer.

## Formatentscheidung

Version 2 bleibt JSON mit einer zentralen Medientabelle pro Projekt. Ein PDF-Original wird pro Importdatei einmal eingebettet. Alle Seiten referenzieren es nach ID und Seitennummer und führen eine unabhängige Bildvorschau. Das ermöglicht vollständigen Transport, einfache Inspektion und direkte Migration der bestehenden Sammlung. Externe Links auf die ursprünglichen Mediendateien sind für die Wiedergabe entbehrlich.

Base64 benötigt ungefähr ein Drittel mehr Platz als die Binärdatei. Änderungen an großen Dokumenten erfordern die erneute Serialisierung des betroffenen Projekts. Desktop-Autosave fasst schnelle Änderungen zusammen. Unveränderte Projekte werden beim Speichern nicht über die IPC-Brücke geschickt. Der Startscan und die Validierung benötigen Speicher proportional zum geladenen Bestand. Der Lasttest mit vier medienreichen Dokumenten erfasst Start, Arbeitsspeicher, fünf Projektänderungen und zwölf Sitzungsfortschreibungen. Frühere Nutzdaten brauchen Platz für die Wiederherstellung. Belege wachsen mit der Zahl der Ablösungen. [Messwerte und Grenzen](Pruefbericht.md#lastmessung-mit-lehrmaterialien)

Für Video oder vollständige HTML-Projektbäume ist ein künftig paketbasiertes Format mit Manifest, binären inhaltsadressierten Ressourcen, Streaming und bedarfsgesteuerter Vorschau vorzuziehen. Die stabilen Medien- und Objekt-IDs, der Importadapter und die Trennung von Sitzung und Dokument erlauben diese Migration. Ein solches Paketformat benötigt eine eigene Migrations- und Sicherheitsabnahme.

## Stand 0.3

Unveränderte native Projekte werden anhand von Dateisystemkennung, Inode, Länge und Änderungszeiten erkannt. Neue und geänderte Inhalte werden vollständig geprüft. Vor dem Öffnen einer einzelnen Revision vergleicht Folio ihre Bytes mit der bekannten SHA-256-Kennung. Der lokale Katalog enthält je Projekt Metadaten und eine kleine erste Folienansicht. Die recherchefähige Bibliothek benötigt den Inhalt der übrigen Folien erst beim Öffnen, Duplizieren oder Exportieren.

Bekannte fehlende Projekte bleiben im Profil nachweisbar. Beim Lesen erscheint eine verfügbare lokale Sicherung ohne Schreibzugriff auf den Synchronisationsordner. Beschädigte Nachfolger können den letzten gültigen Stand auch ohne ausgelieferten Revisionsbeleg nicht verdrängen. Eine Gesamtsicherung mit einer ungeklärten Lücke wird zurückgewiesen. Die eigenständige Bergungsfunktion kennzeichnet ihre Ausgabe. Konfliktidentitäten und Sitzungsverweise unterscheiden Dokument, Zweig und Revision.

Anwendungen verwenden unveränderliche binäre Ressourcen und veröffentlichte Manifeste. Die Gesamtsicherung kopiert und prüft auch diese Daten. Wiederherstellung und transportabler Import prüfen die enthaltenen Prüfsummen. Eine gelöschte Anwendungskarte verschwindet aus der Auswahl. Die Revisionsdateien bleiben auch für ältere Unterrichts- und Konfliktfassungen erhalten. Eine automatische Bereinigung unreferenzierter Binärdateien setzt künftig einen vollständigen Nachweis aller Replikate voraus.

## Reparatur und Teilbergung ab 0.5

Folio kann ein beschädigtes Anwendungsmanifest aus einem erneut importierten Originalbuild wiederherstellen, sobald dessen Bytes zur erwarteten SHA-256-Kennung passen. Projektverweise behalten dadurch ihre Revision. Die vollständige Sicherung prüft Anwendungskarten, Revisionen und benötigte Binärdateien.

Bei beschädigten Karten kann die ausdrückliche Bergung intakte Präsentationen und lesbare Anwendungsressourcen in `Material/` übernehmen. `Bergungsbericht.json` nennt die betroffenen Pfade und Fehler. Vorhandene beschädigte Originalbytes liegen unter ihrer SHA-256-Kennung in `Originale/`. Bei fehlenden Dateien enthält der Bericht den Pfad. Ein teilweise geborgener Anwendungsbestand lässt sich als Materialordner öffnen. Die Wiederherstellung als vollständige Sicherung weist ihn zurück.

Der gespeicherte Objekttyp `camera` enthält Position und Gestaltungseigenschaften. Videoverbindung, Gerätekennung, Berechtigung und eingefrorene Pixel bleiben in der laufenden Ansicht. Erst der Befehl **Als Bild übernehmen** schreibt ein Bildobjekt mit eingebettetem PNG. Autosave, Unterrichtssicherung, Projektkopien und der PDF-Druck lesen das Dokumentmodell.

## Runde 07

Audio und Video verwenden die vorhandenen Verzeichnisse für Blobs und Revisionen unter `.folio-apps`. Identische Bytes werden einmal gespeichert. Kursdateien und Autosave enthalten Referenzen. Über die Materialbibliothek exportierte Projekte bündeln alle referenzierten Binärdateien. Ein Kopieren nur der Projekt-JSON reicht für den Gerätewechsel mit Medien nicht aus. Vor der Stunde die Ressourcenprüfung nutzen. Eine außerhalb von Folio verschobene, veränderte oder noch nicht synchronisierte Datei wird gemeldet. Die Originaldatei des Imports bleibt unverändert.
