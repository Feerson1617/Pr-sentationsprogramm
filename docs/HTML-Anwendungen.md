# Unterrichtsanwendungen in Folio

In der Desktopfassung öffnet **Materialbibliothek → Anwendungen** die persönliche Sammlung. Eine HTML-Datei eignet sich für eigenständige Einzeldateien. Für eine Anwendung mit Skripten, Schriften, Modellen und Medien wählt die Lehrkraft den gebauten Projektordner oder dessen ZIP. Nach der Auswahl lassen sich Name, Kategorie und HTML-Einstiegspunkt festlegen. Das Sternsymbol markiert Favoriten. Unter **•••** sind Vorschaubild, Umbenennen, Aktualisieren und Entfernen erreichbar. Der Import führt ausschließlich den vorliegenden Web-Build im isolierten Präsentationsframe aus.

## Im Unterricht

Über **Plus → Anwendung** wird eine Karte direkt in die laufende Präsentation eingefügt. Die Auswahl bietet die aktuelle Folie, alle Folien oder eine temporäre Nutzung für diese Unterrichtsstunde. Das Modell reagiert direkt auf Eingaben. Bei sichtbaren Werkzeugen dient der Griff links oben zum Auswählen und Verschieben. Größe, proportionale Skalierung, Fixierung, Sichtbarkeit und Ebenen folgen dem gemeinsamen Objektmodell. Im Eigenschaftenbereich sind Maximieren, Wiederherstellen, Neustart und Schließen erreichbar. Ein verdecktes Objekt lässt sich über das Kontextmenü an der Überdeckung erreichen.

Bei einem Update erhalten neu eingefügte Elemente die neue Revision. Vorhandene Unterrichtsfolien behalten ihren bisherigen Einstiegspunkt und ihre Ressourcen. Vor dem Entfernen nennt Folio die bekannten vorbereiteten Präsentationen, welche die Anwendung verwenden. Temporäre Elemente entfallen beim Übernehmen und Speichern einer Unterrichtsfassung. Beim PDF-Druck und in Miniaturen erscheint das gewählte Bild oder der gespeicherte Name.

## Transport und Vertrauensgrenzen

Ordner und ZIPs werden dateiweise in den lokalen Ressourcenspeicher eingelesen. Pfadsegmente, Dateityp, Länge und bei ZIPs die CRC werden geprüft. Die Dateipfade des Archivs bestimmen keine Betriebssystem-Zielpfade. Gleiche Inhalte teilen einen Hash. Ein Projekt mit Anwendungen lässt sich über **Projekt exportieren** als einzelne gepackte Folio-Datei übertragen. **Materialbibliothek → Importieren** nimmt diese Datei in eine andere Desktopbibliothek auf. Der Browserstart ohne Desktopadapter zeigt bei externen Anwendungsrevisionen deren Ersatzdarstellung.

Der registrierte Ursprung jeder laufenden Instanz bedient ausschließlich Dateien ihres Manifests. Die eigenständige Sitzung endet beim Schließen oder Neustarten. Der Ressourcenhandler liefert geprüfte Dateien über offene Dateideskriptoren aus und unterstützt Bytebereiche für Medien. Eigene lokale Unterframes, relative Module, Blob-Worker und WASM sind im Sicherheitsvertrag berücksichtigt. Folios privilegierte IPC-Endpunkte verlangen Hauptfenster und Studio-Ursprung. Content-Security-Policy, Chromium-Sandbox, Navigationsregeln und Netzfilter begrenzen die Rechte des Frames. Externe HTTP-, HTTPS- und WebSocket-Endpunkte gehören nicht zum lokalen Import. Eine spätere Freigabe einzelner Internetanwendungen erfordert einen eigenen Netzwerkvertrag.

Kamera und Mikrofon werden für die laufende Instanz getrennt angefragt. Die Lehrkraft entscheidet im nativen Dialog. Eine erteilte Freigabe erscheint im Objekt. **Neu starten · Freigaben widerrufen** beendet die Instanz und öffnet sie mit frischen Rechten. Echte Kameras, Mikrofone, macOS-Systemberechtigungen und die Sicherheitsprüfung vor breiter Verteilung bleiben Abnahmepunkte.

## Erprobte Anwendungen

Die Einzeldatei „Kontrast untersuchen“ wurde interaktiv bedient, über Folienwechsel hinweg verwendet, exportiert, wieder importiert und im PDF statisch ausgegeben. Die Ressourcentests vergleichen Einzeldatei, Ordner und ZIP und prüfen alte Revisionen nach einem Update.

Der vollständige Sinnblick-Build wurde aus einem getrennten Checkout importiert. Das Projekt aktivierte sein Augenmodul selbst. Der Test prüft gerenderte Dreiecke, das Umschalten zwischen Schnitt und ganzem Auge, die tatsächlichen Treffziele unter Text und Form sowie den Erhalt der Ansicht beim Ebenen- und Folienwechsel. Quelle ist der Stand `86006235258195cae76a6cfe33c0be58f4bd05d1`. [Originalprojekt](https://github.com/Feerson1617/Interaktive-Lernmodelle-SKORM/tree/86006235258195cae76a6cfe33c0be58f4bd05d1)

Für Savannenruhe lag kein ausführbarer Originalbuild vor. Eine eigenständige Pegelanwendung prüft mit synthetischem Eingang Ablehnung, ausdrückliche Freigabe, gemessenen Pegel, Folienwechsel und Schließen. Die Abnahme mit Savannenruhe, echtem Raumpegel und Schulhardware bleibt offen.

## Import, Synchronisierung und Wiederherstellung

HTML-, Ordner- und ZIP-Importe werden zunächst außerhalb der Materialsammlung im lokalen Profil vorbereitet. Bis zur Bestätigung der Karte kann der gesamte Entwurf verworfen werden. Beim Veröffentlichen vergleicht Folio Quellen und Ziele mit dem erwarteten SHA-256 und ersetzt beschädigte Binärdaten nur durch die zum selben Hash passenden Bytes. Bei einem Fehler nimmt Folio die von diesem Vorgang neu angelegten Dateien zurück und berücksichtigt gemeinsam genutzte Inhalte. Die Bereinigung beschränkt sich auf Entwürfe und den fehlgeschlagenen Vorgang. Eine globale Freigabe vermeintlich unbenutzter Inhalte wäre bei getrennten Sicherungen und noch ausstehenden Synchronisierungen unzuverlässig. Erfolgreich veröffentlichte historische Revisionen bleiben verfügbar.

Die Basiskarte bleibt erhalten. Änderungen und Löschungen werden als unveränderliche Nachfolger mit Vorgängerbezug gespeichert. Nach der Synchronisierung unabhängiger Änderungen zeigt die Bibliothek die Parallelfassungen an. Über **Diese Parallelfassung verwenden** lässt sich eine Auswahl zusammenführen. Die Gesamtsicherung umfasst die Kartenhistorie und die Anwendungsrevisionen. Bei einer beschädigten Karte zeigt die Sammlung den Dateinamen an. Der Originalbuild kann als neue Karte importiert werden. Für eine Wiederherstellung mit derselben Kartenkennung steht die geprüfte Bibliothekssicherung zur Verfügung.

**Seitenverhältnis beibehalten** merkt sich beim Aktivieren die aktuelle Anwendungsfläche. Der Browserinhalt skaliert einschließlich seiner Eingabekoordinaten proportional. Ohne diese Einstellung passt sich der Viewport der jeweiligen Elementgröße an. Maximieren hebt das Fenster vorübergehend über den Folienstapel, ohne eine Dokumentänderung auszulösen.

## Direkt auf der Folie ablegen

Eine lokale HTML-Datei, ein Ordner oder ein ZIP lässt sich im Editor und in der Live-Präsentation an der gewünschten Stelle ablegen. Folio übernimmt die Ressourcen in die Bibliothek der Präsentation. Ein direkt abgelegtes Projekt benötigt keine persönliche Anwendungskarte. Mehrere HTML-Seiten führen zur Auswahl des Einstiegs. Verweist eine einzelne HTML-Datei auf lokale Ressourcen, kann die Lehrkraft den zugehörigen Ordner freigeben. Für dynamisch geladene Dateien den vollständigen Projektordner oder sein ZIP ablegen.

Objektkopien starten eine eigene Instanz derselben unveränderlichen Revision. Laufende Gerätefreigaben gehören zur jeweiligen Instanz. Stift und Marker können oberhalb einer Anwendung liegen. Beim Schreiben erhält die Tafel die Zeigereingaben. Nach Wahl von **Auswählen** gilt wieder die normale Ebenenreihenfolge.
