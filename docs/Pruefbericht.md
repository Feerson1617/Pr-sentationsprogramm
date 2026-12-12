# Prüfbericht zu Folio 0.9.6.1

Die native Vorversion wies eine HEIC-Datei per Dateidrag ab. Im neuen Build wurden iPhone-Fotos im Hoch- und Querformat mit bis zu 3024 × 4032 Pixeln sowie ein als HEIC kodierter Screenshot eines neutralen Mac-Testfensters importiert. Das gedrehte Foto erhielt die korrekte Orientierung und behielt sein Display-P3-Farbprofil. Die originalen Eingabedateien wurden per Prüfsumme verglichen. Die Nachweise unterscheiden simuliertes Ziehen echter Dateien im Mac-Fenster und die echte macOS-Zwischenablage. Die Laufzeitprüfungen öffnen die konvertierte PNG-Ressource in der portablen Präsentation und in einem Testlauf des entpackten SCORM-Pilotarchivs.

Die Geräteprüfung auf dem MacBook Air M1 fand das iPhone per USB in Folios Videoauswahl. Der Live-Eingang lieferte 1920 × 1440 Pixel bei gemeldeten 30 Bildern/s ohne Audiotrack. Das direkte Einfrieren hielt das Bild in derselben Größe und schloss den Videotrack. Derselbe Eingang ließ sich erneut starten. Für den Geräteversuch wurde kein Bild gespeichert. Im kabellosen Versuch meldete macOS nur die eingebaute Kamera. Die Unterbrechungstests bei simuliertem `mute`, `unmute` und `ended` wurden separat ausgeführt.

## Prüfbericht zu Folio 0.9.6

**Ausgangsstand** war `1e2aa9645fe4e9ee3103d9623a413b7eec997fbb` auf dem Entwicklungsbranch. In der alten nativen App war die beschriftete Lösung sofort sichtbar und verschwand beim Anklicken. Der Rechtsklick öffnete dort im Editor ein Objektmenü, im sauberen Vortrag keines. Beide Abläufe wurden vor der Änderung im separaten Profil reproduziert.

| Am Mac ausgeführte Prüfung | Ergebnis |
| --- | --- |
| Bestehende markierte Form mit Text und Link | Beim Start weder Form noch Text, ein Auge mit mindestens 44 Bildschirmpixeln Trefferfläche. Ein Klick zeigt die Lösung ohne Navigation. Undo verdeckt sie wieder. Beim Zurückblättern bleibt der Zustand erhalten, beim Neustart ist sie erneut verdeckt. |
| Textfeld, Formbeschriftung und Liste | Bindestrich plus Leerzeichen, Folgepunkt, weicher Umbruch und Ende durch leeren Punkt per Tastatur geprüft. Negative Zahl blieb Text. Mehrzeiliger Listenpunkt mit linkem hängendem Einzug. Das Objekt wuchs bei 30 px. Der Grenzzug ließ die vollständige Textfläche stehen. |
| Druckausgabe | Eine echte native PDF enthält die Lösung und den Listentext durchsuchbar. Keine interaktive Augenschaltfläche. Die frühere PDF-Referenzprüfung mit Originaltext und Markierung wurde zusätzlich wiederholt. |
| Eigenschaften und Objektmenüs | Eigenschaftenfenster bei 1280 × 718 Inhaltsfläche geprüft. Formfüllung, Verdecktschalter und Schriftfarbe lagen im sichtbaren Bereich. Sekundärklick, Control-Klick, gesperrtes Element und Filmstreifen im nativen Fenster automatisiert bedient. |
| Ausrichten und Zuschneiden | Beim Ziehen erschienen zwei gleiche Lücken mit Maßwert. Objekt und gemischte Gruppe rasteten am Innenrand ein. Seitenzug, Freilegen der Originalfläche, proportionaler Eckgriff und Undo am Bild praktisch geprüft. Gedrehte Seitenzüge und die festen Gegenanker zusätzlich als numerische Prüfung. |
| Eigene Bilder und Farben | Mehrfachimport transparenter SVGs, Duplikaterkennung, Einfügen per Klick und Ziehen, tatsächliche Nutzungsreihenfolge, Umbenennen und Entfernen. Ein echter App-Neustart erhielt die Sammlung und die Farbpalette. Eingefügte Bilder und verwendete Farben waren nach Entfernung aus der Sammlung unverändert. Sicherung, Wiederherstellung und Erkennung einer veränderten Sicherung in eigenen Bibliotheksordnern geprüft. |
| Kamera | Der simulierte Videoeingang lieferte auf dem M1 3840 × 2160 Pixel bei gemeldeten 20 Bildern/s ohne Audiotrack. Einfrieren, simulierte Unterbrechung, Fortsetzen, Trennen sowie die ausdrückliche Bildübernahme nach Drehen und Zuschneiden wurden im nativen Programm geprüft. Die übernommene Ressource enthielt die volle gedrehte Quellauflösung. |

**Regressionen.** 253 aktuelle Modell-, Speicher- und Dateitests bestanden. Aus dem unveränderten unabhängigen Archiv wurden 303 überlappende Einzelprüfungen ausgeführt. 292 bestanden, darunter alle vier Fälle aus `review095.test.cjs`. Drei historische Diagnosen verlangen behobene Fehler (R08-01, R08-A, 091-15). Acht weitere Tests setzen durch den aktuellen Auftrag ersetzte Vorgaben voraus. Fünf prüfen die frühere Schriftvergrößerung an den Eckgriffen, ein weiterer dieselbe Anforderung an Formbeschriftungen. Ein Test erwartet Standardgröße 48 und einer einen Kameraaufruf ohne Qualitätswünsche. Die Archivtests wurden nicht umgeschrieben. Die aktuellen Projekttests prüfen die neuen Anforderungen und behalten die Kontrollen für feste Gegenanker, Formate und Kamerafreigaben bei.

Die Laufzeitprotokolle trennen die bisherigen 29 Desktop- und Browser-Suiten, weitere native Abläufe, die neuen Bedienfilme, die Prüfungen der installierten App sowie die Lieferpaketprüfungen. Der Updateversuch 0.9.5 → 0.9.6 mit isoliertem Profil erhielt Dokument, Ordner, Favoritenstatus, Materialpfad und Testeinstellung. Bundle-Identifier und stabiler Startpfad blieben gleich. Tests haben die persönliche Bibliothek und die regulären Einstellungen nicht verwendet.

**Offene Geräteprüfungen.** macOS hat zum Prüfzeitpunkt keine iPhone-Integrationskamera angeboten. Weder die physische iPhone-Pause noch höherer Detailgewinn, Bildrate oder Latenz am tatsächlichen iPhone sind bestätigt. [Manueller Gerätevergleich](Kamera-Erprobung.md). Der physische Sekundärklick mit Maus oder Trackpad wurde auf Wunsch als offen dokumentiert. Die Prüfung per automatisierter Eingabe belegt das Verhalten der nativen Anwendung. Physisches Smartboard und Schul-LMS bleiben ebenfalls offen.

## Historischer Prüfbericht zu Folio 0.9.5

**094-05 ist am Ausgangscommit `b86881d3` reproduziert und mit dem unveränderten Archivtest nach der Korrektur geprüft.** In 0.9.4 vertauschten neun der zwölf Varianten X und Y ohne Rückfrage. Auf dem Mac trat der Fehler sowohl im Punktdiagramm mit Zeit links als auch im Liniendiagramm mit Zeit rechts auf. Vorher-Bilder und das Originalprotokoll sind im Sichtprüfungsarchiv enthalten.

| Praktische Prüfung im nativen Programm | Ergebnis mit 0.9.5 |
| --- | --- |
| Zeit links und rechts, Linie und Punkte, leere Zellen und Fehlwertmarkierungen | Die kompakte Zuordnung schlägt Zeit als X und Temperatur als Messreihe vor. Nach der Bestätigung werden zunächst keine Messpunkte gezeichnet. |
| Messzeitpunkte nacheinander in der Tabelle eintragen | Die Temperaturen 15, 17 und 18 erscheinen bei 0, 1,5 und 10 Minuten. Die gezeichnete mittlere X-Position beträgt 15 % der Spannweite. Nach dem Speichern sind die Spaltenreferenzen unverändert. |
| Bereits gefüllte Zeitreihe | Zwei Klicks ab ausgewählter Tabelle. Die Punkte liegen an denselben numerischen Positionen. |

Alle 249 lokalen Tests und die fünf aktuellen unabhängigen Archivtests bestanden. Zu Letzteren gehören die 160 Gruppenvergleiche, 96 Zeitreihenvarianten und die Ausführung der Einfügefunktion über simulierte Schnittstellen. Einschließlich der älteren unabhängigen Tests bestanden 296 von 299 teilweise überlappenden Fällen. Die drei historischen Diagnosen R08-01, R08-A und 091-15 erwarten früheres Fehlverhalten. Die getrennte native Prüfung verwendet die am festen Speicherort installierte ARM64-App, ein eigenes Profil und eine eigene Materialbibliothek.

Der Updateversuch von 0.9.4 auf 0.9.5 erhielt im Testprofil Präsentation, Ordner, Favoritenstatus, Materialpfad und Testeinstellung. Die Laufzeitprotokolle der früheren Suiten, Alias-, Browser- und SCORM-Prüfungen liegen im Sichtprüfungsarchiv. Touch und LMS werden dort simuliert. Ein physisches Smartboard, Projektor, iPad und das tatsächliche Schul-LMS wurden in dieser Runde nicht geprüft.

## Historischer Prüfbericht zu Folio 0.9.4


Ausgangscommit war `46c82bd1b2e2244dac7064d92125a1ce9b6adf03`. Die Tests 093-06 und 093-07 aus `Folio_Unabhaengige_Pruefnachweise_46c82bd1.zip` schlugen vor der Korrektur unverändert fehl. Beide Fälle wurden außerdem in der bisherigen nativen App auf dem MacBook Air M1 nachgestellt.

| Fall | Beobachtung in 0.9.3 | Beobachtung in 0.9.4 |
| --- | --- | --- |
| Gruppen 1 und 2, Messdauer 12 und 15 s | Die Säulen hatten die Höhen 1 und 2 zu den Kategorien 12 und 15. | Die Säulen zeigen 12 und 15 Sekunden. Die Kategorieachse trägt „Gruppe“ mit den Werten 1 und 2. |
| Gruppen A und B, dieselben Messwerte | Die Datenzuordnung öffnete sich mit „Zeit (s)“ als vorgeschlagener Kategorie. | Zwei Klicks ab ausgewählter Tabelle erzeugen den Balkenvergleich für A und B. |
| Probennummern 1, 2 und 10 | Ergänzende Gegenprobe zur Achsenskalierung. | Die mittlere Kategorie liegt bei 50 % der gezeichneten X-Spanne. |
| Messzeitpunkte 0, 1,5 und 10 min | Bestandsprüfung einer echten Zeitreihe. | Der mittlere Punkt liegt bei 15 % der X-Spanne. Die Notizspalte wird ausgelassen, die vorbereitete zweite Messreihe bleibt gebunden und liefert keine erfundenen Punkte. |

### Prüfumfang

- **Unabhängige Prüfung.** Vorher bestanden 9 von 11 aktuellen Archivtests, nachher alle 11. Mit den älteren Prüfungen bestanden 291 von 294 teilweise überlappenden Tests. R08-01 erwartet ein ungültiges Tabellenmaß, R08-A eine ungewollte globale Übernahme aus einer Folienvorlage und 091-15 einen fehlenden Hinweis beim Wechsel der dargestellten Einheit. Diese drei unveränderten historischen Diagnosen bleiben rot. Die vier Vollbild-Komponententests des Archivs verwenden einen Auszug. Seine Funktionskörper wurden mit dem aktuellen Produktionscode abgeglichen. Der native Vollbildtest prüft zusätzlich das echte Fenster.
- **Lokale Modell- und Dateitests.** 246 von 246 bestanden. Vier neue Tests kombinieren die Datenrollen mit allen vier Diagrammtypen. Darin enthalten sind 160 Gruppenvergleiche und 96 Kombinationen aus Zeit, Notizen und gemessenen oder ausstehenden Werten. Weitere Fälle prüfen konkurrierende Größen, Kennungen, Zahlenintervalle und unterschiedliche Einheiten.
- **Grafische Bedienung.** Die native Prüfung wählt die Tabelle, erstellt das Diagramm mit den sichtbaren Bedienelementen und vergleicht die tatsächlich gezeichneten Werte und Punktpositionen. Für Gruppen, Proben, Orte und die eindeutige Zeitreihe genügen zwei Klicks. Mehrdeutige Messpaare und Punktdiagramme mit Textgruppen öffnen die kompakte Zuordnung. Bildschirmaufnahmen, Bedienfilm und der native Vektor-PDF-Export sind im Sichtprüfungsarchiv enthalten.
- **Zusätzlicher XY-Grenzfall.** Bei „Gruppe | B (g) | Zeit (s)“ mit zwei nummerierten Gruppen und noch ausstehenden Messwerten schlägt die native App Zeit als X und B als Messreihe vor. Nach Bestätigung bleibt die Reihe verknüpft und das Diagramm enthält null Messpunkte. Der native PDF-Export des Prüfdokuments enthält neun Seiten.
- **Bereitgestellte Fassung.** Die native ARM64-App trägt die Version 0.9.4 und den bisherigen Bundle-Identifier. 301 Dateien des Web-Builds und zwölf Desktop-Dateien stimmen byteweise mit der installierten App überein. Der Start über den Desktop-Alias und die Übernahme eines bearbeiteten Projekts samt aktiver ID, Ordnern, Favorit, Bibliothekspfad und Testeinstellung wurden mit einem isolierten Profil geprüft.
- **Bestand und Prüfgrenzen.** Das Update wurde mit einer eigenen Bibliothek und einem eigenen Profil geprüft. Gespeicherte Diagramme behalten ihre Bindungen, auch wenn sie in einer älteren Fassung vertauscht angelegt wurden. Sie lassen sich über **Diagrammdaten bearbeiten → Datenzuordnung ändern** berichtigen. Touch- und LMS-Prüfungen verwenden Simulationen. Eine physische Abnahme mit Smartboard, Projektor, iPad oder dem tatsächlichen Schul-LMS gehört nicht zu diesem Nachweis.

## Historischer Prüfbericht zu Folio 0.9.3


Ausgangsstand auf dem MacBook Air M1 war `6147c9b3fc4ee88fe7b2c266507629973a63d6de`. Das unabhängige Archiv wurde vor und nach der Korrektur mit denselben Solltests ausgewertet. Für die native Gegenprobe wurde die bisherige App vor dem Austausch separat aufbewahrt. Sämtliche Programmstarts, Dateiänderungen und Wiederherstellungen der Abnahme verwendeten eigene Testprofile und Testbibliotheken.

| Unabhängiger Befund | 0.9.2 im nativen Fenster | 0.9.3 im nativen Fenster |
| --- | --- | --- |
| 092-08 · Kategoriale Altersgruppen | Kein Punkt für 10-19, 20-29 und 30-39. | Alle drei Punkte zu 4, 7 und 3 sichtbar. Die drei Klassenbeschriftungen blieben im nativen Vektor-PDF durchsuchbar. |
| 092-09 · Fehlende Ergebnisse | Für „fehlt“ war die Spalte B als X vorausgewählt. | Zeit bleibt X. A und B werden ohne zusätzlichen Zuordnungsdialog gebunden. Der Eintrag „fehlt“ bleibt eine Lücke, eine später eingetragene Null erscheint in Live. |
| 092-10 · Letzte gewählte Reihe entfernt | Keine sichtbaren Punkte, obwohl die übrige Reihe zwei Werte enthielt. Bei nur einer Reihe fehlte der direkte Auswahlweg. | Beide übrigen Messwerte sofort sichtbar, bei eigenständigen und gebundenen Diagrammen. Undo/Redo stellt die jeweils passende Auswahl wieder her. |

### Verspätete Vollbildantworten

Der Test verwendet das tatsächliche einfache macOS-Vollbild der Folio.app. Alle Fensterbefehle werden wirklich ausgeführt. Nur die Antwort an das Programm wird im Testprozess gezielt zurückgehalten. Bei 0.9.2 war der Editor nach Abbruch bereits freigegeben, während das Fenster bis zur verspäteten Antwort noch im Vollbild stand.

Vier Abläufe mit 0.9.3 prüften einen Abbruch per Klick oder Esc sowie den Ablauf des bestehenden Zeitlimits. Die alte Bestätigung wurde während der nächsten Vorbereitung, während der neuen Live-Sitzung oder nach deren Ende freigegeben. Ein weiterer Fall lieferte während der neuen Sitzung eine späte Ablehnung. Das echte Fenster war nach Abbruch wieder im Editorzustand. Beim nächsten Start erreichte es Vollbild und blieb bis zum regulären Ende dort. Für jeden Ablauf wurden genau zwei Eintritte und zwei Austritte festgestellt. Kein veralteter Rückruf löste einen weiteren Fensterwechsel aus. Die Ursache des historischen 90-Sekunden-Einzelfalls bleibt rückwirkend offen.

### Getrennte Prüfebenen

- **Unabhängige Tests.** 14 von 17 aktuellen Fällen im Ausgangsstand, 17 von 17 nach der Korrektur. Zusammen mit den früheren unabhängigen Tests bestanden 280 von 283 teilweise überlappenden Fällen. Die drei unveränderten historischen Diagnosen R08-01, R08-A und 091-15 erwarten ausdrücklich ein ungültiges Tabellenmaß, eine unbeabsichtigte globale Vorlagenplatzierung beziehungsweise einen fehlenden Hinweis auf die Reihenauswahl. Alle aktuellen Solltests bestanden. Die SVG-Strukturtests verwenden den JSX-Adapter des Prüfarchivs. PDF-Referenztests und sechs lokale Signalisierungstests wurden ebenfalls ausgeführt.
- **Lokale Modell- und Dateitests.** 242 von 242 bestanden. Neue Fälle unterscheiden kategoriale Klassen, ungültige X- oder Y-Zahlen und echte Nullwerte. Die Zuordnung wurde auch mit umgestellter Zeitspalte, Notizen, unbekanntem Platzhaltertext, unterschiedlichen Einheiten und ohne Messspalten geprüft. Die lokale Erwartung aus 0.9.2, nach einem Löschvorgang „0 von 1“ anzuzeigen, wurde durch die neue Sollanforderung ersetzt. Die unabhängigen Tests blieben unverändert.
- **Native Bedienung und Speicherung.** Nach der Änderung von B (g) zu B (kg) zeigte das Diagramm die kompatible A-Reihe samt Einheitenhinweis. Undo stellte B wieder her. Nach dem Löschen wurden beide Quelltypen gespeichert, die App beendet und erneut geöffnet. Eine frühere Version wurde über die Bibliothek als Kopie geöffnet. Die Kopie behielt den Messwert 1, das weiterbearbeitete Ausgangsprojekt den Messwert 88. Das Sichtpaket enthält die Vorher-/Nachher-Bilder, eine Bedienungsaufzeichnung und Laufprotokolle.
- **Bereitstellung und Geräte.** Updateversuch mit unverändertem Originalprojekt, Ordnern, Favoriten, Materialpfad und Testeinstellung. Den Stand der tatsächlich entpackten Mac-, Browser- und SCORM-Archive dokumentieren die Lieferprotokolle im Sichtpaket. Touch-Eingaben und LMS sind simuliert. Smartboard, Projektor, iPad und das tatsächliche Schul-LMS wurden in dieser Runde nicht physisch geprüft.

## Historischer Prüfbericht zu Folio 0.9.2

Geprüft auf dem MacBook Air M1 gegen den veröffentlichten Ausgangsstand `19048aa8b05b1b3aca226a81af5921871f065be6` und die installierte Entwicklungsfassung 0.9.2. Sämtliche Bedienungsversuche liefen mit isolierten Profilen und Testmaterial. Zum Nachvollziehen im Sichtprüfungsarchiv zuerst **Unterricht/Gruppenversuch.webm** und **Unterricht/Gruppenversuch.pdf** öffnen.

### Befunde am laufenden Programm

| Fall | 0.9.1 vor der Änderung | 0.9.2 nach der Änderung |
| --- | --- | --- |
| 091-11 | Im Balkendiagramm mit 63 Reihen und 760 × 452 Folieneinheiten entstanden 189 Rechtecke mit negativem Maß. | Kein negatives Rechteck. Die Grafik nennt „12 von 63 Reihen · g“. Alle Reihen bleiben für die Auswahl verfügbar. |
| 091-12 | Die Linie für „Kontrolle, 1, 2“ enthielt nur zwei Messpunkte. | Alle drei Kategorien haben ihren Messpunkt. Numerische Skalen und XY-Abstände wurden getrennt geprüft. |
| 091-13 | „Kontrolle / nicht gemessen“ wurde ohne Nachfrage zur Kopfzeile. | Die Zuordnung öffnet sich mit der ersten Zeile als Datenzeile. Eindeutige Überschriften bleiben beim Zwei-Klick-Weg. |
| 091-14 | Die leere „Probe B (g)“ fehlte in der Bindung. | Linie und Punktdiagramm bleiben an A und B gebunden. Eingabe von 3,5 und 5 in Live, Undo/Redo, Verschieben und Verkleinern im selben Ablauf. |
| 091-15 | Nach der Änderung von g zu kg fehlte eine Reihe ohne sichtbare Mengenangabe. | Das Diagramm nennt die angezeigte Anzahl und Einheit. Wechsel zwischen g und kg im Datenfeld. Beide Angaben sind im nativen PDF als Text auffindbar. |

### Live-Start und Rückkehr

Der historische 90-Sekunden-Ablauf mit 248 Projekten enthielt keine Einzelmessungen. Er trat bei zwölf Wiederholungen mit der alten App und 324 Testprojekten nicht erneut auf. Eine konkrete Schwachstelle wurde im instrumentierten Zwischenstand gemessen. In allen zwölf Durchläufen fehlte die Abschlussmeldung von `document.exitFullscreen()` nach 3,5 Sekunden. Damit ist eine störanfällige Teilphase belegt. Der ursprüngliche Einzelfall lässt sich ihr rückwirkend nicht sicher zuschreiben.

Die installierte 0.9.2 wurde mit derselben synthetischen Bibliothek geprüft. Je drei Durchläufe umfassten eine leere Präsentation, ein zwölfseitiges PDF-Projekt, einen Text mit Lesbarkeitswarnung und ein Messdiagramm. **12 von 12** erreichten nachweislich das native Vollbild, den Editor und einen abgeschlossenen Speichervorgang. Die Messwerte stammen aus diesen Durchläufen und sind keine garantierten Zeitgrenzen.

| Teilphase | Messbereich |
| --- | --- |
| Bedienanforderung bis Beginn Vollbildwechsel | 10–15 ms |
| Nativer Vollbildwechsel | 353–359 ms |
| Lokale Ressourcen prüfen | unter 1–38 ms |
| Lesbarkeit samt Schriftinitialisierung, soweit erforderlich | bis 1,7 ms. Vier gemessene Schriftinitialisierungen mit 0,3–0,4 ms. |
| Warnungsdialog | Einmal sichtbar und am Mittelpunkt erreichbar. Die automatisierte Antwort erfolgte nach 26 ms. |
| Sitzung erzeugen | bis 8 ms |
| Startanforderung bis erstellte Sitzung | 365–418 ms |
| Beenden bis bestätigte Rückkehr in den Editor | 359–375 ms |
| Ausstehendes Speichern nach Rückkehr abschließen | bis 65 ms |

Bei absichtlich ausbleibender Vollbildantwort war der Editor nach manuellem Abbruch in 61 ms wieder bedienbar, beim Zeitlimit nach rund 4,9 s. Für eine ausbleibende Schriftinitialisierung waren es 8,9 s und für einen gemeldeten Schriftfehler 0,84 s. In jedem Fall gelangen ein echter neuer Start, die Rückkehr und das Speichern im selben Prozess. Das Sichtprüfungspaket enthält den alten 90-Sekunden-Fehler, Zwischenstände, Abbrüche und erfolgreiche Wiederholungen.

### Abdeckung und Grenzen

- **Unabhängige Originalprüfungen.** 247 von 249 früheren und 16 von 17 zuletzt hinzugekommenen Prüfungen bestanden. Drei unveränderte Diagnosen verlangen früheres Fehlverhalten. R08-01 erwartet ein ungültiges Tabellenmaß, R08-A eine ungewollte globale Vorlagenplatzierung, 091-15 die Abwesenheit des jetzt sichtbaren Hinweises. Alle vier neuen Sollabweichungen traten vor der Korrektur auf und bestanden danach. Ein zusätzlicher positiver Solltest fordert jetzt die sichtbare Reihenzahl und Einheit.
- **Automatisierte Modellprüfungen.** Die lokale Testsammlung mit Modell- und Dateifällen umfasst 238 bestandene Tests. Der Layoutvergleich umfasst alle vier Typen, sechs Breiten und sechs Anzahlen bis 63 Reihen mit automatischer und ausdrücklicher Auswahl. Geprüft wurden Geometrie, Achsenrichtung, X-Klassifikation, einheitenbewusste Darstellung, explizite Auswahl und Bindung an die kopierte Quelle.
- **Dateisystem und Wiederherstellung.** Zwei verknüpfte Diagramme überdauerten das Schließen und Öffnen der App. Eine frühere Sicherung wurde über die Bibliothek als eigenständige Arbeitskopie geöffnet. Die Bindung blieb editierbar, das Ausgangsprojekt behielt seinen Messwert. Der 0.9.1-auf-0.9.2-Updateversuch mit Testmaterial erhielt Projekt, Materialpfad, Ordner, Favoriten und Testeinstellung. Die Originaldatei blieb bytegleich.
- **Native Bedienung und Ausgabe.** Fensteraufzeichnung des Gruppenversuchs, durchsuchbarer Vektor-PDF-Export, 0.9.1-Diagrammabnahme, sechs ältere 0.9-Unterrichtsabläufe und 29 bisherige Regressionstestsuiten wurden ausgeführt. Alle 29 Suiten endeten erfolgreich. Die feste App wurde über den Finder-Alias gestartet. Die Signatur und 301 Dateien des Produktivbuilds wurden mit dem installierten Bundle verglichen.
- **Tatsächliche macOS-Tooltips.** Für „Mehr“, „Form hinzufügen“ und „Präsentation umbenennen“ zeigen separate Aufnahmen die eingeblendete Sprechblase des Folio-Prozesses. Nach Verlassen verschwand das jeweilige Hilfefenster. Die Eingaben wurden automatisiert im Testfenster ausgelöst. Frühere Versuche ohne sichtbares Tooltipfenster sind mitgeliefert.
- **Simulierte Eingabe und Geräte.** Maus- und Tastaturabläufe wurden automatisiert, Touchereignisse emuliert. Der SCORM-1.2-Pilot lief im separaten nativen Fenster der Folio.app gegen ein lokales simuliertes LMS. Drei XY-Punkte, der relative X-Abstand 0,25, Navigation, Initialize und Finish wurden geprüft. Ein physisches Smartboard, Projektor, iPad und das tatsächliche Schul-LMS waren nicht Teil dieser Abnahme.

## Historischer Prüfbericht zu Folio 0.9.1

## Ergebnis der Stabilisierung

Geprüft wurde auf dem MacBook Air M1 gegen den veröffentlichten Ausgangsstand `5e33308bede08a9c6fdbe78b390ea8581e40257c` und die anschließend bereitgestellte native App 0.9.1. Die sechs neuen Sollabweichungen traten vor der Änderung sowohl im unabhängigen Prüfsatz als auch im laufenden Programm auf. Die Aufnahmen zeigen ausschließlich Testmaterial. Alle App-Starts für die Abnahme verwendeten getrennte Profile und Bibliotheken.

| Unabhängiger Fall | Vor der Änderung | Nach der Änderung im nativen Fenster |
| --- | --- | --- |
| 090-11 · Gedrehter Westgriff | Die Vorschau wurde 40,8 Punkte breit, der Endzustand sprang auf 220. Der Gegenanker wanderte um rund 172 Fensterpunkte. | Vorschau und Endzustand jeweils 220 × 300. Gemessene Abweichung des Gegenankers rund 0,016 Fensterpunkte. |
| 090-12 · Import | Eine gültig eingelesene Datei behielt eine Objektfläche von 80 × 50 trotz größerer Darstellung. | Der eingelesene Rahmen misst 220 × 160. |
| 090-13 · Kopfzeile löschen | Alle drei Beschriftungen verschwanden, der Verweis auf die gelöschte Zeile blieb erhalten. | Alle drei Beschriftungen einschließlich Einheiten blieben erhalten. Eine davon wurde neu beschriftet, gespeichert und per Undo zurückgesetzt. |
| 090-14 · Erste Probe ohne Zahlenwert | „Probe A / fehlt“ wurde ungefragt zur Überschrift. | Die Zuordnung öffnet sich mit ausgeschalteter Überschriftenoption. Ein separater Einheitenversuch wechselte am vorhandenen Objekt zwischen °C und g und per Undo zurück. Bei einem direkt eingegebenen Datensatz bleibt der Name der einzeln angezeigten Reihe in der aktivierten Legende sichtbar. |
| 090-15 · Säule wird Linie | Der mittlere X-Wert 1,5 lag zwischen 0 und 10 auf halber Strecke. | Er liegt bei 0,15 der Strecke. Eine bewusst kategoriale Achse blieb beim Rundgang durch alle vier Typen erhalten. |
| 090-16 · Kleine Legende | Vier Namen und sechs verschiedene Farben bei sieben Reihen. | Alle sieben Namen und sieben verschiedene Farben sichtbar. Die PDF-Seite enthält alle sieben Namen als Text und die Grafik als Vektorpfade. Ein Nullwert trägt eine Markierung, ein fehlender Wert bleibt leer. |

### Getrennte Prüfebenen

- **Unabhängige Originalprüfungen.** 247 von 249 bestanden. Alle 17 Diagrammtests bestanden, vorher waren es 11 von 17. Die beiden roten historischen Diagnosen R08-01 und R08-A verlangen das frühere fehlerhafte Tabellenmaß bzw. eine unbeabsichtigte globale Vorlagenplatzierung. Beide Tests blieben unverändert. Die SVG-Strukturprüfung des Archivs verwendet einen JSX-Adapter. Ihre Ergebnisse wurden zusätzlich mit der nativen Darstellung verglichen.
- **Lokale Modell- und Dateitests.** 234 bestanden. Die neue Abdeckung umfasst 16 Typwechsel in drei Achseneinstellungen, bis zu 63 Reihen, Grenzwerte bei Gruppen und Folientransfer sowie die Datenbindung nach Strukturänderungen. Vier Drehwinkel, acht Griffe, Einzelobjekte und gemischte Gruppen wurden mit magnetischen Zielen in drei Größenstufen geprüft.
- **Native Bedienung.** Bei 18° Drehung wurden alle acht Griffe vergrößert und verkleinert. Die größte gemessene Abweichung des Gegenankers lag bei rund 0,025 Fensterpunkten. Die sieben Legendennamen lagen bei 1024 × 640 und 1280 × 718 vollständig im Diagramm. Zwei Klicks ab aktivierter eindeutiger Tabelle, Messwerteingabe während der Präsentation, Tabellenänderung, Undo/Redo, vollständiges Beenden und erneuter Start. Eine frühere Fassung mit Messwert 11,25 wurde über die Bibliothek als Kopie geöffnet und weiterbearbeitet. Das Ausgangsprojekt behielt 31,5. Der PDF-Export sowie die Vorschau wurden mit echten Dateien und Fensterausgaben geprüft.
- **Menüs und Bilder.** Formen-, Haupt-, Kontext-, Bibliotheks- und Live-Dateimenü sowie Diagrammauswahl, Zuordnung und Datenbearbeitung wurden geöffnet und bedient. Das Viererraster hatte am Rand rund 220 × 121 Fensterpunkte, mit Zielen ab 103 × 53. Beim breiten Bestandsbild blieben Darstellungsart und Bilddaten nach unverändertem Öffnen und Schließen gleich. Ein anschließender echter Zuschnitt, Undo und Redo wurden verglichen. Getrennte PDF-Prüfungen bestätigten durchsuchbare Texte, Drehungen und Ausschnitte.
- **Update und lokaler Pilot.** Über den Finder-Alias gestartet. Der Updateversuch 0.9.0 → 0.9.1 mit derselben Testbibliothek behielt unter anderem Projekt, Ordner, Favoriten, Materialpfad und Testeinstellung. Alle 301 Dateien des Produktivbuilds stimmen byteweise mit dem installierten App-Paket überein. Lokaler SCORM-1.2-Betrieb mit LMS-Simulation und emulierter Touch-Eingabe geprüft, einschließlich dreier XY-Messwerte und ohne externe Netzanforderung.

### Grenzen und Auffälligkeiten

Die Automation bestätigte den getroffenen Button, seinen Hilfetext und den Wechsel beim Verlassen. Das tatsächliche Erscheinen und Verschwinden der von macOS gezeichneten Tooltip-Sprechblase bleibt auf Wunsch offen. Physische Projektion, Smartboard, iPad und das Schul-LMS wurden in dieser Runde nicht als Gerätetest durchgeführt.

Die 29 bisherigen Laufzeitsuiten wurden erneut ausgeführt. Beim Lastlauf mit 248 Testprojekten lief der dritte Live-Start einmal nach 90 Sekunden ins Zeitlimit. In zwei getrennten Wiederholungsläufen gelangen alle sechs Starts. Das Erstprotokoll bleibt erhalten. Aus dem einmaligen Zeitlimit lässt sich keine gesicherte Ursache ableiten.

Das Sichtprüfungsarchiv enthält Vorher-/Nachher-Aufnahmen, echte Fensteraufzeichnungen, Vektor-PDFs und die Laufprotokolle. Die vollständige Lieferkennung steht in jeder COMMIT.txt. Frühere Prüfmengen, lokale Tests und unabhängige Tests überschneiden sich und werden getrennt ausgewiesen.

## Historischer Prüfbericht zu Folio 0.9.0

## Ausgangslage

Geprüft wurde auf dem MacBook Air M1 unter macOS 27.2.1. Der lokale Entwicklungsbranch und GitHub standen bei Beginn auf `06c4065806921b2606e39d00686ebc63017770f4`. Der Arbeitsbaum war sauber. Es lag keine zusätzliche Umsetzung von 0.8.3 vor. Das unabhängige Archiv zu diesem Commit diente als Prüfmaterial. Testläufe verwendeten getrennte Profile und künstliche Bibliotheken. Den vollständigen Liefercommit nennt die `COMMIT.txt` in jedem Archiv.

| Abschnitt | Tatsächlich ausgeführt | Ergebnis |
| --- | --- | --- |
| A · Bedienkorrekturen | Im nativen Fenster ein gekürztes Textfeld geprüft und Live gestartet. Vier Pfeilrichtungen am Objekt und in Tabellenzellen sowie Foliennavigation geprüft. Getrennte Prüfung des exakt passenden Bibliothekstexts mit abschließendem Leerzeichen. | Vorwarnung nennt das Textfeld. Live zeigt keine Markierung. Die Navigation bleibt kontextabhängig. Nachgestellte Leerzeichen erzeugen keine zusätzliche Zeile. |
| B · Bild und Menüs | Formenmenü im nativen Fenster geöffnet, Fensterbreite von 1060 auf 880 Punkte geändert und die sichtbaren Trefferflächen geprüft. Hauptmenü, Kontextmenü, Escape und Außenklick bedient. Bild vergrößert, im Rahmen verschoben und vollständig eingepasst. | Keine abgeschnittenen Auswahlflächen. Das Bild bleibt erhalten. Der PDF-Rundlauf enthält weiterhin importierte Originalseiten und durchsuchbaren Text. |
| C · Kleiner Prototyp | Vor der Erweiterung im sauberen Live-Modus eine Tabelle aktiviert, den Diagrammbefehl und die Linie gewählt, anschließend einen vorhandenen Wert korrigiert. | Die tatsächlich gezeichneten Linienkoordinaten änderten sich. |
| C · Unterrichtsablauf | Messwerte und neue Zeile in der Tabelle ergänzt, Grafik verschoben und vergrößert, Linie in XY geändert, ungültigen Wert korrigiert, Undo/Redo, Weiterblättern und Unterrichtskopie geprüft. Kopie aus dem isolierten Materialbestand nach Neuladen geöffnet. | Fensteraufnahme in `Nachweise/Unterricht/Unterricht.webm`. Die X-Werte 0, 1,5 und 10 lagen im korrekten Abstandsverhältnis. Bei ungültigem Y verschwand nur der betreffende Punkt. |
| C · Quellobjekt und Übertragung | Verbundene Gruppe in der App dupliziert, Quelltabelle gelöscht, Verbindung manuell gelöst und beide Vorgänge rückgängig gemacht. Zusätzlich Kopien, Folienvorlagen, gemeinsame und feste Bereiche im Modell geprüft. | Die duplizierte Grafik verwendet ihre eigene Tabellenkopie. Ohne Quelle bleibt der Datenstand erhalten. Undo stellt die ursprüngliche Bindung wieder her. |
| C · Direkte Eingabe | Im Diagrammdatenfeld einen mehrzeiligen Zellblock eingefügt, Säulen- und Balkendarstellung, eine Reihe mit Null, negativen Wert, ungültige Zahl sowie Hinzufügen und Entfernen von Messzeilen bedient. | Sofortiges Zeichnen ohne Aktualisierungsschaltfläche. Ungültige Eingaben bleiben im Datenfeld sichtbar. |
| Ausgabe und Profil | Nativen PDF-Export der Unterrichtskopie auf Text, Zeichenpfade und eingebettete Bilder untersucht. Update von 0.8.2 auf 0.9.0 mit derselben Testbibliothek und demselben Testprofil ausgeführt. Finder-Alias über LaunchServices gestartet. | PDF enthält Titel, Einheiten, Achsentexte und Vektorpfade. Auf der Testseite war kein Bildobjekt erforderlich. Materialpfad, unberührte Originaldatei, Ordner, Favorit, aktives Projekt und gespeicherter Testwert blieben erhalten. |

### Bedienaufwand und Entscheidung für das Raster

Bei bereits aktivierter Tabelle reichten im eindeutigen Fall **zwei Klicks**. Dieselbe Auswahl funktionierte mit zwei emulierten Touchereignissen im nativen Fenster. Eine rechteckige Teilmarkierung mit Überschriften wurde direkt übernommen. Drei numerische Spalten ohne Überschrift öffneten die kurze Zuordnung.

Am Folienrand belegte die Viererauswahl im Raster rund **220 × 121 Fensterpunkte**. Die vier Ziele maßen mindestens **103 × 53 Punkte**. Eine kreisförmige Versuchsanordnung derselben Schaltflächen benötigte rund **248 × 198 Punkte**. Beide Anordnungen waren erreichbar. Das Raster beansprucht weniger Platz und lässt die deutschen Typnamen unmittelbar am Symbol stehen. Gemessen wurden Geometrie und Trefferflächen. Eine Nutzerstudie zu Bewegungsgeschwindigkeit oder Vorlieben war nicht Teil des Tests.

### Regression und Grenzen

Die lokale Modellsuite umfasst **228 bestandene Tests**. Nach A und B liefen die damals vorhandenen 223 Tests jeweils erfolgreich. Das unabhängige Archiv lieferte sechs überlappende Prüfmengen mit insgesamt 232 Ergebnissen einschließlich der sechs mobilen Python-Prüfungen. **230 bestanden**. Die beiden unveränderten historischen Diagnosen `R08-01` und `R08-A` erwarten ausdrücklich eine abgewiesene gleichmäßige Spaltenbreite beziehungsweise einen globalen Timer auf fremden Bestandsfolien. Das korrigierte Verhalten erfüllt diese alten Fehlererwartungen nicht. Alle **elf** neuen `082-*`-Originalprüfungen einschließlich `082-04` bestanden. Die unabhängigen PDF-Vergleiche liefen zusätzlich. Diese Zahlen sind keine Summe voneinander unabhängiger Produktmerkmale.

Alle 28 bisherigen Laufzeitsuiten und der zusätzliche native 0.8.2-Nachtest endeten erfolgreich. Diese 29 Läufe und die gezielten Bedienprüfungen haben getrennte Protokolle im Sichtprüfungspaket. Dort stehen auch die Kontrollen der verpackten Browser-, Mac- und SCORM-Fassungen. Die Kamera-Regressionsläufe verwenden simulierte Videoeingänge. Der SCORM-Test verwendet ein lokales Test-LMS mit blockiertem externem Netzwerkzugriff.

Nicht erneut physisch abgenommen wurden iPad bzw. Apple Pencil, Smartboard, Fernbedienung, Finder-Drag, Beamerbetrieb mit Monitorwechsel und das schulische LMS. Das native Fenster, seine veränderten Abmessungen sowie emulierte Touchereignisse sind davon getrennt ausgewiesen. Die Anzeigezeit der nativen Titelhinweise hängt von Browser und Betriebssystem ab.

---

# Historischer Prüfbericht zu Folio 0.8.2

## Gezielte Nachkorrektur auf dem MacBook Air M1

Ausgangspunkt war der native Build zu `08098d018f7f4002e10dca8ea33621a6e8073890`. Der Ausgangsbuild und die aktuelle Entwicklungsfassung wurden jeweils mit eigener Testbibliothek und temporärem Profil gestartet. Die Lieferkennung steht in der `COMMIT.txt` jedes Archivs.

| Ablauf | Beobachtung im nativen Fenster |
| --- | --- |
| Präsentationstasten | In 0.8.1 ersetzte B nach einem Klick auf die Form „Arbeitsauftrag“ deren Inhalt durch „b“. In 0.8.2 dunkelte B die Präsentation ab. Punkt stellte sie wieder her. T schaltete die Werkzeuge. Leertaste, Bild-ab und Pfeil rechts wechselten die Folie, Bild-auf und Pfeil links kehrten zurück. Der Formtext blieb auch nach vorheriger Texteingabe erhalten. |
| Bewusstes Schreiben | Im Editor begann B auf der ausgewählten Form sofort die Eingabe. In Live erlaubte Doppelklick die Eingabe von „b.t T“ einschließlich Leerzeichen. Aufdecken mit hinterlegtem Folienlink, Undo, Gruppendrehung und Zeichnen wurden erneut bedient. |
| Zellinhalt und Tabellenrahmen | Die dreizeilige Zelle benötigte mit Schriftgröße 26 einschließlich Umbruch und Innenabstand 99 Pixel bei 50 Pixeln verfügbarer Höhe. Die Zelle erhielt eine Eckmarkierung, der kurze Nachbartext „Ja“ keine. Bei bewusst gewählter Schriftgröße 12 verschwand die Markierung. Undo stellte sie wieder her. Die Tabelle ragte rechts über die Folie. Bereitschaft und Exportdialog meldeten den Rand sowie Zeile und Spalte des abgeschnittenen Inhalts. Der Startdialog erschien nach dem macOS-Vollbildwechsel sichtbar vor der Folie. |
| Formen und Katalog | Die Textoberkante derselben Form lag oben bei 0, mittig bei 47 und unten bei 93 Pixeln im Innenrahmen. Undo und Redo stellten die Positionen wieder her. Die erzeugte Miniatur zeigte drei getrennte Schriftzeilen aus Absatz und Zeilenumbruch. Der blaue Text am um 78° gedrehten Pfeil belegte horizontal 20 und vertikal 3 Pixel Abstand zwischen den äußersten gemessenen Farbpixeln. |
| Saubere Ausgabe | Das Auslassungszeichen der zu langen Formbeschriftung war in 0.8.1 in Live sichtbar. In 0.8.2 erschienen die Hinweise im Editor, in der Unterrichtsbereitschaft und vor der PDF-Ausgabe. In der sauberen Präsentation fehlten alle drei Editorzeichen. Der echte PDF-Export enthielt „Arbeitsauftrag“ als durchsuchbaren Text und keine zusätzlichen Hinweiszeichen. |
| Bedienungswege | Die inneren Trennlinien ließen sich mit einem Zug verschieben. Einfügen benötigte je einen Klick, Löschen je zwei. Direkteingabe in der ausgewählten Zelle benötigte keinen weiteren Klick. Alle acht Außengriffe, Aufdecken per Klick oder simuliertem Touch und die reduzierte Seitenleiste im 1280 × 718 Punkte großen Fenster wurden erneut geprüft. |
| Aktualisierung | Beim Wechsel von 0.8.1 auf 0.8.2 im selben isolierten Profil blieben aktive Präsentation, bearbeiteter Projektstand, Ordner, Favoritenstatus, Materialpfad und Testeinstellung erhalten. Die Original-Testdatei blieb bytegleich. macOS öffnete die Entwicklungsfassung über den Finder-Alias und startete die Testpräsentation. |

### Regression und unabhängige Prüfnachweise

**222 lokale Modell- und Dateisystemtests bestanden.** Aus `Folio_Unabhaengige_Pruefnachweise_08098d01.zip` wurden die Originalfälle mit den lokalen Produktionsmodulen wiederholt. Die Prüfmengen überlappen sich. Die 188 älteren Fälle (25 + 157 + 6) und die zwölf neuen Fälle bestanden vollständig. Von den weiteren 21 Tests bestanden 19. Die zwei historischen Diagnosen erwarten ausdrücklich die frühere ungültige Spaltenbreite und die frühere Ausbreitung eines globalen Vorlagenelements. Die aktuellen Sollprüfungen für beide Korrekturen bestanden. Das ergibt **219 von 221** im Originalarchiv. Der gesonderte PDF-Referenzvergleich erhielt 868 von 868 dunklen Schriftpixeln. Dieser Modell- und Pixelvergleich ergänzt den nativen PDF-Export.

Die Einzelprotokolle der 28 bestehenden Laufzeitsuiten, der gezielten nativen Bedienprüfung, der PDF-, Browser-, SCORM- und Startprüfungen liegen im Sichtprüfungsarchiv. Die Läufe umfassen native Fenster, ergänzende Chromium-Tests, lokale Dienste und synthetische Geräteeingaben. In der lokalen LMS-Simulation blieben die Pfeilbeschriftung, der Folienlink und das Aufdecken per Touch bedienbar. Die Bildschirmbilder und Bedienfilme stammen aus den jeweiligen Testprojekten.

### Grenzen der Abnahme

Die auf dem M1 getesteten Fernbedienungsbefehle wurden als Tastaturereignisse ausgelöst. Eine physische Präsentationsfernbedienung, ein Smartboard, die Projektion und das Schul-iPad mit itslearning stehen für die Geräteabnahme aus. Der PDF-Export gibt den gewählten Folienausschnitt wieder. Bei Überlauf entscheidet die Lehrkraft über Zellmaße, Schriftgröße oder eine Aufteilung der Tabelle. Die Katalogminiatur verwendet die Grundschrift des Objekts. Gemischte Zeichenformatierung bleibt in der eigentlichen Folie und im PDF erhalten.

## Historischer Prüfstand 0.8.1


## Entwicklungsrunde 08.1 auf dem MacBook Air M1

Verglichen wurden der native Ausgangsbuild 0.8.0 zum Commit `284e68fe` und der native arm64-Entwicklungsbuild 0.8.1. Die vollständige Lieferkennung steht in jeder ZIP in `COMMIT.txt`. Die Tests verwendeten temporäre Profile und Testbibliotheken. Der Finder-Alias verweist auf die feste Entwicklungs-App.

| Gegenstand | Beobachtung im laufenden Programm |
| --- | --- |
| R08-01 | Sechs Spalten mit Gewicht 0,1. Im Ausgangsbuild scheiterte die Speicherung nach gleichmäßiger Verteilung. In 0.8.1 bleiben Gewichte, Undo-Verlauf und die gültige gespeicherte Fassung bei dieser Bedienung unverändert. |
| R08-02 | Der seitliche Griff konnte die Breite vorher auf 4 Einheiten und alle drei Zellbreiten auf 0 ziehen. Mit Rahmenstärke 2 stoppt er jetzt bei 92. Vorschau und Endstand zeigen drei Zellen mit jeweils 28 Einheiten nutzbarer Breite. |
| R08-03 | 64 Zeilen in einem ursprünglich 120 Einheiten hohen Rahmen hatten vorher 0 nutzbare Höhe. Die neue Rahmenhöhe beträgt 1410 und jede Zelle hat 20 Einheiten. Die letzte Zeile lässt sich beim Bearbeiten durch Scrollen erreichen. Die Präsentation und der PDF-Export zeigen den Folienausschnitt. |
| Zellfokus | Nach Einfügen einer vierten Spalte blieb der Fokus früher leer. Undo ließ keine markierte Zelle zurück. In 0.8.1 wechseln Fokus und Markierung beim Undo von Spalte vier nach drei und beim Redo zurück. Löschen und Weiterarbeiten nach Undo/Redo wurden ebenfalls bedient. Ein Außenklick schließt die spontane Live-Zelle und die Randwerkzeuge. |
| Tabellen am Rand | Kleine Tabelle um 18° nahe der oberen linken Ecke gedreht. Einfügen benötigte je einen Klick, Löschen je zwei. Im normalen Tabellenfall wurden die Ereignisse für Mauszug, simulierte Berührung, Direkteingabe und Doppelklick mitgezählt. Alle acht Außengriffe wurden gezogen. |
| Formtext | Rechteck, abgerundetes Rechteck, Ellipse, Dreieck, Linie und Verbindungspfeil durch Tippen beschriftet. Mischformatierung, alle acht Griffe, Umbruch, Überlaufhinweis und spontane Live-Eingabe geprüft. Alle sechs Beschriftungen ließen sich aus dem nativen PDF als Text extrahieren. |
| Seitenleiste | Bei 1280 × 718 Punkten Fensterinhalt waren Aufdecken, Einblendschritt, Folienlink, Linienstärke, Deckkraft, Füll- und Rahmenfarbe ohne Scrollen sichtbar. Kein horizontaler Überhang. Der Drehgriff wurde einzeln und für eine Gruppe geprüft, mit Einrasten, Alt, Undo und Redo. |
| Aufdecken | Vorhandene Formabdeckung und neu aktiviertes Textfeld mit Einblendschritt. Einzelklick und simulierte Berührung im sauberen Live-Modus, rückgängig und wiederholt, danach erneut gestartet. Kein Folienwechsel beim Aufdecken, kein Aufdecken beim Zeichnen. Ausgangsdatei bytegleich. |
| Vorlagen | Einzelfolienvorlagen lokalisieren globale Elemente beim Einfügen. Die übrigen Zielfolien bleiben unverändert. Modellprüfungen vergleichen Gruppen-IDs, Verbindungsziele und Reihenfolge mit dem normalen Folientransfer. |

### Aussage der automatisierten Prüfungen

219 lokale Modell- und Dateisystemtests bestanden. Für die unabhängigen Tests aus `Folio_Unabhaengige_Pruefnachweise_284e68fe.zip` wurden die aktuellen Projektmodule lokal übersetzt. Für die gelieferten Plattformadapter wurden lokale Pfade angepasst. Vor der Korrektur bestätigten Modelltest und grafischer Ablauf alle drei Fehler. Anschließend bestanden alle drei Sollprüfungen sowie die 188 älteren Fälle. Das unveränderte unabhängige Archiv ergibt **207 von 209**. Seine beiden weiterhin roten Diagnosetests erwarten ausdrücklich den früheren ungültigen Rechenwert beziehungsweise die frühere globale Ausbreitung eines Vorlagenelements. Eigene Tests prüfen den gewünschten Gegenfall, einschließlich Zurückweisung einer absichtlich beschädigten Datei. Die unabhängige PDF-Prüfung erhielt alle 868 Referenz-Schriftpixel.

Die Testprotokolle im Sichtprüfungsarchiv unterscheiden native Fenster, ergänzende Chromium- und SCORM-Läufe, Modelltests und Dateisystemtests. Der SCORM-Pilot wurde im lokalen LMS-Testfenster gestartet. Die Formabdeckung reagierte auf Touch und Undo. Die Pfeilbeschriftung war im SCO sichtbar und editierbar. Der Test beobachtete keine externen Anfragen und keine persistente Datenbank.

### Offene Geräteabnahmen

Der Mac-Lauf umfasst keine physische Touchoberfläche. Unabhängige Sichtprüfung durch die Lehrkraft, Finder-Zug von Hand, Excel als Zwischenablagequelle, Schul-iPad mit itslearning, Smartboard, externe Kamera und Projektion bleiben offen. Die native Entwicklungsfassung ist lokal ad hoc signiert und nicht notarisiert. Frühere Hardwarebefunde werden nicht als neue Geräteprüfungen gezählt.

## Historischer Prüfstand 0.8.0


## Entwicklungsrunde 08 auf dem MacBook Air M1

Ausgangspunkt war der unabhängig teilgeprüfte Commit `cf57b1a18cb83e986e78a2e4d4774ec32562f2a4`. Der vollständige Liefercommit steht in der `COMMIT.txt` jedes Archivs. Die folgenden Prüfungen wurden von der Entwicklung auf macOS 27.2.1 mit Node 24.21.0 und Electron 42.11.18 für arm64 ausgeführt. Die persönlichen Materialien und Einstellungen wurden für keinen Test verwendet.

### Bedienungswege im laufenden Programm

Ausgangspunkt war eine bereits ausgewählte Tabelle im nativen Editor. Gezählt wurden die im Electron-Fenster eingegangenen Pointer- und Klickereignisse. Beim Ziehen wurden Beginn, Zwischenstand und Ergebnis geprüft. Die Touch-Ereignisse kamen aus Chromiums Eingabeschnittstelle. Für den automatisierten Mauszug wurde das Testfenster kurz ausgeblendet, um eine Unterbrechung durch den physischen Mauszeiger zu vermeiden.

| Vorgang | Gemessen |
| --- | --- |
| Innere Spaltengrenze mit der Maus verschieben | 1 Zug |
| Innere Zeilengrenze mit Touch verschieben | 1 Zug |
| Zeile oder Spalte zwischen zwei vorhandenen einfügen | je 1 Klick |
| Zeile oder Spalte über Randmarke und Kontextmenü löschen | je 2 Klicks |
| In eine ausgewählte Zelle tippen | 0 zusätzliche Klicks |
| Bestehenden Zelltext mit der Maus bearbeiten | 1 Doppelklick |

Die Trennlinien änderten nur benachbarte Größen. Außenmaße und Schrift blieben erhalten. Wiederholt wurden die Prüfung der acht äußeren Griffe und ein Zug in der gedrehten Tabelle. Weitere Prüfungen umfassten Bereichsauswahl, Formatieren, Duplizieren, Verteilen, Zellnavigation und Undo/Redo einschließlich Live-Bearbeitung. Die [Bedienungsübersicht](Bedienung.md) erfasst auch Foliennavigation, Gruppierung, Bibliothek, Gestaltung, Export und Live-Werkzeuge. Einfügen einer Standardtabelle und Übertragen der Präsentationsvorgaben benötigen jeweils einen Klick. Präzise Zahlenwerte und abweichende Tabellenanfangsmaße sind weiter erreichbar.

### Zwischenablage, Vorlagen und Folienlinks

Der Test verwendete die tatsächliche macOS-Zwischenablage mit reproduzierbaren HTML- und TSV-Daten. Er prüfte Zeilenumbrüche innerhalb einer Zelle, geschützte Tabs, Anführungszeichen, leere Zellen, Umlaute und Einfügen in eine bestehende Tabelle mit Erhalt der Zielformatierung. Ein Undo nahm die ganze Einfügung zurück. Ein Kopiervorgang aus einer laufenden Excel-Installation wurde nicht geprüft.

Die native Prüfung speicherte eine Folie mit gebundenen Formen, Tabelle, interaktiver HTML-Anwendung und 96 MiB PCM-Audio über das Folienkontextmenü als Vorlage. In einer zweiten Präsentation mit anderem Seitenverhältnis ließen sich die Kopie ändern, die Anwendung bedienen und das Audio abspielen. Die gespeicherte Vorlage und das Quellprojekt blieben unabhängig. Umbenennen, Kategorien, Aktualisieren, Löschen, Neustart und die Aufnahme der Vorlagenressourcen in die Gesamtsicherung wurden geprüft. Präsentationsvorgaben für neue Objekte sowie die ausdrücklich ausgelöste Übertragung auf den Bestand ließen sich nachvollziehen und rückgängig machen.

Die Prüfungen der Folienlinks umfassten Umordnen, Umbenennen, Entfernen der Zielfolie und das Übertragen zwischen Dokumenten. Native Live-Ansicht und SCORM-Pilot lösten den Sprung über das Linksymbol aus. Die Bedienung eingebetteter Inhalte blieb möglich.

### Regressionen und Materialbibliothek

210 lokale Modell- und Dateisystemtests bestanden. Aus dem älteren unabhängigen Archiv zu `f8e1fe0b` wurden 157 Testfälle und sechs Signalisierungstests erneut ausgeführt. Der PDF-Kompositor erhielt alle 868 geprüften dunklen Schriftpixel seiner Markerreferenz. Die Zahlen beziehen sich auf getrennte, teilweise überlappende Prüfsammlungen. Die im Auftrag genannten 25 bestandenen Fälle zu `cf57b1a1` sind ein früherer Fremdbefund. Das optionale zusätzliche Prüfarchiv lag für diese Runde nicht vor.

Die Laufzeitprüfungen deckten unter anderem Gruppen und alle acht Griffe, magnetische Ausrichtung, Timer im laufenden Countdown, Medienwiedergabe, gebundene Verbindungen, Tafel, Referentenansicht, Projektwechsel, Dateiablage, Vektor-PDF, Versionswiederherstellung und Kamera mit synthetischem Eingang ab. Bei der Dateiablage wurden echte Dateien über native Chromium-Eingabeereignisse übergeben. Die Sicherung und Wiederherstellung der 96-MiB-Audiodatei wurde bytegenau verglichen. Zwei Einfügungen verwendeten denselben Blob, die Projektbeschreibung belegte 935 Byte.

| Bibliotheksvergleich, je ein Lauf mit 248 Präsentationen und denselben 72.960.504 Byte Eingangsdaten | 0.7 | 0.8 |
| --- | ---: | ---: |
| Erster Start mit Katalogaufbau | 9.286 ms | 8.477 ms |
| Start mit vorhandenem Katalog | 1.139 ms | 1.055 ms |
| Bibliothek öffnen | 125 ms | 116 ms |
| Suchen | 34 ms | 38 ms |
| Großes Projekt öffnen | 1.007 ms | 949 ms |
| Projekt wechseln | 242 ms | 237 ms |
| Autosave abschließen | 383 ms | 364 ms |
| Arbeitssatz nach Warmstart | 423 MiB | 423 MiB |
| Arbeitssatz bei geöffnetem großen Projekt | 783 MiB | 828 MiB |

Die gemessenen Bytezahlen für Bibliothek und Versionsbestand waren in beiden Läufen gleich. Die Suchzeit und der Arbeitssatz beim großen geöffneten Projekt lagen im 0.8-Lauf höher. Die Einzelmessungen erlauben keine Aussage über Langzeitverbrauch oder statistisch belastbare Geschwindigkeitsunterschiede. Die Vorlagenansicht lädt ihre Einträge erst beim Öffnen.

### Native App, Aktualisierung und Prüfgrenzen

Der Abschlussbefehl prüfte Architektur und Signatur und erneuerte die App an `release/Folio-darwin-arm64/Folio.app` sowie den Finder-Alias **Folio – Entwicklung** auf dem Desktop. Der Alias ließ sich über LaunchServices öffnen. Im isolierten Profil waren Editor, Live-Modus und Speichern funktionsfähig. Ein eigener Test führte eine 0.7- und anschließend eine 0.8-App auf derselben Testbibliothek aus. Aktive Präsentation, bearbeiteter Inhalt, Ordner, Favoriten, Materialpfad und lokaler Einstellungswert blieben erhalten. Die ursprüngliche Materialdatei war bytegleich.

Das neue Leinwandsymbol liegt in zehn macOS-Iconvarianten von 16 bis 1024 Pixeln vor. Die von macOS gelieferten Bilder für Finder und laufendes Programm wurden mit dem Bundle verglichen und visuell geprüft. Dock und Programmwechsel wurden über das Symbol der laufenden regulären App technisch geprüft. Eine persönliche Sichtkontrolle direkt im Dock und beim Drücken von ⌘-Tab steht aus.

Offen bleiben die unabhängige grafische Abnahme durch die Lehrkraft, der physische Finder-Drag, Bedienung am echten Touchgerät oder Smartboard, externe Kamera und Projektion sowie itslearning auf dem Schul-iPad. In Runde 08 wurden keine neuen Aufnahmen der eingebauten Kamera erstellt. Das frühere Hardwareergebnis ist unten dokumentiert. Die Entwicklungs-App ist ad hoc signiert und nicht notarisiert.

## Historischer Prüfbericht zu Folio 0.7.0


## Messbedingungen für Runde 07

Die frühere unabhängige Abnahme bezog sich auf `f8e1fe0b`. Die Wiederholung durch die Entwicklung verwendet die Testdefinitionen aus diesem Archiv über Adapter gegen den aktuellen Quellcode, die nativen CommonJS-Module und den aktuellen PDF-Kompositor. Sie ist keine neue unabhängige Freigabe. Unter den 163 Fällen sind 157 Node-Tests und sechs Signalisierungstests. Hinzu kommen 204 lokale Modell- und Speichertests. PDF-Referenz und Markerkomposition erhalten alle 868 geprüften dunklen Schriftpixel. Die Prüfungen der Anwendung laufen mit isolierten Projektordnern.

Prüfgerät ist ein MacBook Air mit Apple M1, macOS 27.2.1, Node 24.21.0 arm64, npm 11.19.0 und Electron 42.11.18. Die ad hoc signierte Folio.app startete auf diesem Mac und bestand die native PDF- und Referentenfensterprüfung. Die eingebaute FaceTime-HD-Kamera lieferte 640 × 480 Pixel ohne Audiotrack. Der Track endete auf Anforderung. Der Versuch speicherte keine Bilder. Fehler-, Trennungs- und Einfrierversuche verwendeten synthetische Eingänge. Zwei lokale Chromium-Kontexte konnten im getrennten Mobilprototyp über HTTPS und WebRTC ein synthetisches Bild übertragen.

Der Lastversuch importiert zweimal eine generierte PCM-Datei mit 96 MiB Nutzdaten. Jede Einfügung hat eine eigene Objekt-ID und verweist auf denselben Blob. Die Projekt-JSON belegte in zwei Läufen 935 bis 936 Byte. Die gut komprimierbare Testdatei belegt im portablen ZIP rund 1,1 MiB. Bei bereits komprimiertem Video ist eine solche Reduktion nicht zu erwarten. Das Original, der transferierte Blob, die Sicherung und die Wiederherstellung wurden per SHA-256 verglichen. Eine fehlende oder absichtlich beschädigte Kopie löste vor dem Unterricht eine Warnung aus.

| Einmalmessungen auf demselben M1 | Erster Lauf | Zweiter Lauf |
| --- | ---: | ---: |
| Start bis zur sichtbaren Folie, leeres Projekt | 718 ms | 1.408 ms |
| Start mit zwei Verweisen auf die WAV-Datei | 824 ms | 1.811 ms |
| Nativer Dateiimport bis zur sichtbaren Audiosteuerung | 811 ms | 1.305 ms |
| Bibliothek öffnen | 44 ms | 73 ms |
| Ausstehendes Autosave bis zum Abschluss | 73 ms | 70 ms |
| Summierter Electron-Arbeitssatz vor / maximal während Import | 423 / 540 MiB | 351 / 498 MiB |
| Arbeitssatz nach Neustart, kurzer Wiedergabe und Freigabe | 453 MiB | 406 MiB |

Der Arbeitssatz enthält auch GPU-, Renderer- und Hilfsprozesse. Prozessmessungen nach einem Neustart erlauben keine Aussage über einen möglichen Langzeit-Speicherverlust. Die Videowiedergabe lief beim Bearbeiten der Geometrie weiter. Die Audiokonfiguration überdauerte den Folienwechsel nur bei globaler Platzierung. Im PDF bleiben die Medien stumm. Tabelleninhalte ließen sich nach dem Neustart einer Unterrichtsfassung aus dem PDF extrahieren.

Die native Dateiablage wurde über Chromiums Drag-and-drop-Ereignisse mit echten lokalen Dateien ausgeführt. Eine Person hat die Eingabe mit physischem Trackpad, Maus oder Smartboard nicht abgenommen. Weder USB-/Integrationskamera noch externe Projektion oder itslearning auf dem Schul-iPad sind durch die genannten Tests freigegeben.

Die praktische Griffprüfung verwendet in Runde 07 zusätzlich einen eigenen automatisierten Touch-Zeiger in Electron. Bei gleichzeitigen Bewegungen der macOS-Systemmaus kann Chromium einen automatisierten Mauszug vorzeitig abbrechen. Die Prüfungen vergleichen weiterhin den sichtbaren Zwischenstand mit dem übernommenen Ergebnis. Die Medienprüfung zieht mit der Maus. Die frühere Mausprüfung der Transformationskorrekturen liegt separat bei.

Der Start über macOS-LaunchServices öffnete die regulär gebaute Folio.app mit eigener Testbibliothek und konnte eine Live-Sitzung speichern. Das native PDF für Audio und Video enthielt beide Dateinamen. Maximieren, Wiederherstellen und Ebenenwechsel behielten die laufende Videoinstanz.

Die aktuellen Belege stehen im Sichtprüfungspaket unter `Nachweise`. Die dortige Datei `LIESMICH.md` ordnet Fotos, Aufzeichnungen und Protokolle den Prüfungen zu. Die folgenden Abschnitte beschreiben frühere Fassungen und deren damalige Belegdateien.

## Entwicklungsrunde 06

Ausgangspunkt ist `0979b9311b05bb553799f5963196a1e3c6cb6b7c`. Die vier Testdefinitionen aus dem übergebenen Archiv wurden mit dem Original verglichen. Auf dem Ausgangsstand reproduzierte 097-01 den zu großen Trefferbereich des Radierers. Auf dem Lieferstand bestehen die vier Originalfälle und die vollständige Suite mit 185 Tests. Die unabhängige PDF-Prüfung erhielt alle 868 dunklen Schriftpixel ihrer Markierungsreferenz.

| Praktische Prüfung | Ergebnis | Datei im Sichtprüfungspaket |
| --- | --- | --- |
| Transformieren | Vier Ecken, vier Seiten, feste Gegenanker, gedrehte Elemente, gemeinsame Gruppe aus Form, Text, Bild, Timer, Stift und PDF. Vergleich der laufenden Vorschau mit dem Zustand nach dem Loslassen, auch für Schriftgröße und Kontur. Test mit zwei Editor-Zoomstufen, Pointer-Cancel, Fokusverlust, Undo/Redo und erneutem Öffnen. | Acht-Griffe.webm, Gemischte-Gruppe.webm, Gedrehte-Form.png, Griffabnahme.txt |
| Countdown | Laufenden Countdown in Editor und Live breitgezogen und wieder zusammengeschoben. Zusätzliche Zeitbedienung erscheint und verschwindet bei laufender Uhr. | Timer-Live-Griffe.webm, Timer-Seitengriff.png |
| HTML und Tafel | Am laufenden Augenmodell mit Three.js alle acht Griffe bedient. Frame-Instanz und Modellansicht blieben auch beim Gruppieren mit Text, Ziehen und Rückgängigmachen erhalten. | Anwendungen-WebGL.txt, Anwendung-Unterricht.webm |
| Dateiablage | Gemischte Dateien, Folienkoordinaten bei Zoom, vollständiger Ordner, Kopie und Projektwechsel. Verzögertes Lesen bis nach dem Wechsel von der Live-Kopie zum selben Editorprojekt führte zum Abbruch des Imports. | Editor-Grundlagen.txt, Editor-Dateiablage-Gruppen.webm |
| Marker ohne PDF-Quelle | Zwei Seiten aus Folio-Text mit und ohne überlagerte Markierungen als natives PDF ausgegeben. Alle 1.465 ausgewerteten dunklen Schriftpixel blieben dunkel, 2.875 helle Hintergrundpixel trugen die Markierung. | Marker-ohne-PDF.pdf, Griffabnahme.txt |
| Lokale Dokumentenkamera | Im Electron-Fenster die Freigabe abgelehnt und erneut erteilt. Mit simulierter Videoquelle eingefroren, gedreht, zugeschnitten, Aufnahme beendet, Geräteverlust simuliert und als Bild übernommen. Vor der Übernahme blieb die Medientabelle leer. Das statische PDF enthielt nur den Namen. Kamera-Kopien starteten ohne Stream. Der alte Track endete beim Sitzungswechsel. | Dokumentenkamera.webm, Kamera-Standbild.png, Dokumentenkamera.txt, Kamera-Export.pdf |
| Mobile Kopplung | Lokales HTTPS, QR-Grafik, einmalige Einladung, Verbrauch des Tokens, Zustimmung auf beiden Geräten und Freigabe der Videoquelle in zwei Chromium-Kontexten geprüft. Die verwaltete Richtlinie `WebRtcIPHandling=disable_non_proxied_udp` lieferte auf beiden Seiten null direkte ICE-Kandidaten. Folio gab die Kamera frei und meldete die verfügbare lokale Alternative. Die Bildübertragung zwischen physischen Geräten ist offen. | Mobilkamera-HTTPS.txt |
| Auslieferung | ARM64-Dateien und Ad-hoc-Codesignaturen überprüft. Das gepackte ASAR mit Linux-Electron in einem eigenen Netzraum ausgeführt. Browserpaket nach dem Entpacken über Python-HTTP und SCORM-Pilot mit lokalem Test-LMS geprüft. | macOS-Bundle.txt, ASAR-offline.txt, Browserpaket-offline.txt, SCORM-Pilot.txt |

Die Laufzeitaufnahmen stammen aus Linux-Electron. Physische Mac-, USB- und Integrationskamera, Gatekeeper, Smartboard, Beamer, Savannenruhe mit realem Mikrofon sowie Safari, MDM und itslearning im Schulnetz benötigen eine Geräteabnahme. Das Apple-Silicon-Bundle wurde unter Linux gebaut. Eine Developer-ID-Signatur, Notarisierung und die macOS-seitige ASAR-Integritätsdurchsetzung erfordern eigene Verteilungstests. Der persönliche Mac-Desktop war in dieser Umgebung nicht zugänglich.

Die älteren Abschnitte dokumentieren den jeweiligen historischen Prüfstand.

## Entwicklungsrunde 05

Ausgangspunkt ist `ca197ee32e9b4936cb99ef20961954b6873c9577`. Das nachgereichte Prüfarchiv enthält die 13 Fälle aus `additional-ca.mjs` und die 16 Fälle aus `additional218.mjs`. Auf dem Ausgangsstand bestehen 26 von 29. CA-01, CA-02 und CA-03 reproduzieren die gemeldeten Fehler. Nach der Korrektur bestehen alle 29 sowie die 89 früheren unabhängigen Fälle. Sie sind in den 172 bestandenen automatisierten Tests enthalten. Die Testdefinitionen der beiden nachgereichten Dateien wurden mit den Originalen byteweise verglichen. Im Sichtprüfungspaket liegen die Prüfsummen und beide Laufprotokolle.

| Gegenstand | Durchgeführte Prüfung | Beleg im Sichtprüfungspaket |
| --- | --- | --- |
| Kopieren und Dateiablage | Betriebssystemdateien über Chromiums Drag-Schnittstelle in das laufende Electron-Fenster gezogen. Bild und ausgewählte PDF-Seite gemeinsam abgelegt, abgebrochen, zurückgenommen und wiederhergestellt. HTML bei vergrößerter Ansicht, ZIP und kompletter Ordner im Live-Betrieb. Eine relative Beilage blieb nach Entfernen des Quellordners verfügbar. | Editor-Grundlagen.txt, Editor-Dateiablage-Gruppen.webm |
| Gruppieren und Ausrichten | Auswahlrahmen, Gruppe proportional skaliert, an der Folienmitte eingerastet und per Alt frei verschoben. Kopieren zwischen 4:3 und 16:9, Kontextmenü, Fixieren, erneutes Öffnen und PDF mit extrahierbarem Originaltext. | Editor-Gruppe.png, Gruppe-Einrasten.png, Gruppe-4zu3.pdf |
| Unterricht | Arbeitsblatt und Bild importiert. Stift, Marker, Radierer und Laser bedient. Hilfe und Timer gemeinsam, danach die Lösung eingeblendet. Zurückgeschaltet, Abdeckung verschoben, Bildschirm abgedunkelt. Laufender Timer, separat gespeicherte Unterrichtsfassung, erneutes Öffnen und PDF geprüft. | Tafel-Bedienung.txt, Tafel-Markierungen.png, Tafel-Unterricht.webm, Tafel-Unterricht.pdf |
| Schrift unter dem Marker | Beim ersten PDF-Vergleich verblassten Buchstaben unter zwei Markerstrichen. Nach Umstellung auf direkt komponierte Vektorstriche bleiben 796 von 796 geprüften dunklen Schriftpixeln dunkel. 1.492 helle Hintergrundpixel zeigen die Markierung. | Tafel-Bedienung.txt, testbarer Vergleich in tests/marker-pdf.py |
| Überlagerte Webanwendung | Reales Sinnblick-Augenmodell mit 197.384 gerenderten Dreiecken. Am selben Punkt traf die Eingabe erst den darüberliegenden Strich, nach dem Verschieben der Ebene die Anwendung. Die Instanz blieb nach dem Folienwechsel bedienbar. | Anwendungen-WebGL.txt, Tafel-WebGL.png, Anwendung-Unterricht.webm |
| Dauerlast | 320 Stiftstriche mit 960 Punkten in 7,785 s. 95 Prozent der Gesten dauerten höchstens 40 ms, einschließlich Teststeuerung. 61 gemessene IndexedDB-Schreiboperationen. Belegter JavaScript-Heap vor/nach der Folge 5/16 MiB. Nach erneutem Laden waren alle Striche vorhanden. | Tafel-Last.json |
| PDF und bisherige Bedienung | Die unabhängig mitgelieferten PDF-Prüfungen sowie die bisherigen Editor-, Layout-, Migrations-, Timer-, Kamera-, Transfer- und Wiederherstellungstests wurden wiederholt. | PDF-unabhaengig.txt, Regression-*.txt, Vorbereitung.txt, Revisionspruefung.txt |
| Auslieferungsstand | Apple-Silicon-Bundle und ASAR byteweise gegen Build und Laufzeitabhängigkeiten geprüft. Das ASAR wurde unter Linux-Electron mit ausschließlich Loopback gestartet. Browser-ZIP separat ausgepackt und offline geprüft. Der SCORM-1.2-Pilot verwendet den lokalen Testplayer. | macOS-Bundle.txt, ASAR-offline.txt, Browserpaket-offline.txt, SCORM-Pilot.txt |

Die Laufzeitaufnahmen stammen von Linux mit Chromium beziehungsweise Electron. Zeiger, Stift und Touch wurden über die Browser-Teststeuerung eingegeben. Die Zeitwerte messen einschließlich Ereigniszustellung und Teststeuerung. Eine physische Messung von Stift-zu-Bild-Latenz am Smartboard, die Bedienung im Finder auf Apple Silicon, ein realer Präsentationsklicker, Savannenruhe mit echtem Mikrofon und die Schul-iPad-Abnahme in itslearning stehen aus.

## Protokolle früherer Entwicklungsrunden

Die folgenden Zahlen und Dateinamen gehören zu den damaligen Sichtprüfungspaketen. Der seinerzeit offene Originalabgleich aus Runde 04 ist oben für Runde 05 dokumentiert.

## Entwicklungsrunde 04

Ausgangspunkt ist `2186791a8375c9d5953767001eca3e4e275fbebb`. Vier neue Regressionen reproduzierten die im Auftrag beschriebenen Fehler an diesem Git-Stand. Dieselben vier Fälle bestehen nach der Korrektur. Das Sichtprüfungspaket enthält beide Läufe. Für den direkten Vergleich mit den 16 Fällen aus `additional218.mjs` fehlt das unabhängige Archiv zu diesem Ausgangsstand. Die älteren unabhängigen Originalfälle sind weiterhin eingebunden.

| Geprüfter Ablauf | Umgebung und Beobachtung | Protokoll im Sichtprüfungspaket |
| --- | --- | --- |
| Kern und Speicher | 133 Tests bestanden, darunter 63 bisherige unabhängige Kernfälle und 26 unabhängige Dateisystemfälle. Getrennte Materialordner erzeugten zwei unabhängige Kartennachfolger. Beide blieben nach der Synchronisierung zugänglich. Eine vollständige Bibliothekssicherung ließ sich mit einer älteren, weiterhin verwendeten Anwendungsrevision wiederherstellen. | Kernpruefung.txt, Unabhaengig-Kern.txt, Unabhaengig-Dateisystem.txt |
| Unterrichtsvorbereitung | Linux-Electron mit Betriebssystem-Zwischenablage. Ein Screenshot wurde zum Bildobjekt, eine Mehrfachauswahl wechselte in ein zweites Projekt. Gruppierte Folienaktionen, Auswahlprojekt und Formatübertragung wurden über die Oberfläche bedient. | Vorbereitung-Test.txt, Vorbereitung.webm, Vorbereitung-Mehrfachauswahl.png |
| App-Fenster und Eingabe | Reales Fenster im gemeinsamen Folienstapel. Ein zunächst verdecktes Fenster nahm maximiert Eingaben an. Nach der Wiederherstellung stimmten Position, Abmessungen, Rotation und Ebene überein. Das feste Layout behielt seinen internen Viewport, das responsive erhielt die neue Breite. | Anwendung-Laufzeit.txt |
| Anwendungen und Gerätefreigaben | HTML aus einem ZIP und das Sinnblick-Augenmodell mit 197.384 gerenderten Dreiecken. Der Zustand überlebte den Folienwechsel. Virtuelle Kamera und virtuelles Mikrofon benötigten nach dem Widerruf erneut eine Freigabe. Geschlossene Frames wurden entfernt. Chromium kann Prozessspeicher für spätere Aufrufe behalten. | Anwendung-Laufzeit.txt, Anwendung-Unterricht.webm |
| Unvollständige Synchronisierung | Nach Entzug der benötigten HTML-Ressource erschien vor dem Live-Start der Hinweis mit Dateiname. Die Lehrkraft konnte die übrige Präsentation starten. | Unterrichtsbereitschaft.png |
| Auslieferungsstand | Apple-Silicon-Bundle auf Linux erstellt. Code-Seiten, Ad-hoc-Signatur und Inhalt des ASAR geprüft. Genau dieses ASAR lief mit Linux-Electron in einem Netzwerknamensraum mit ausschließlich Loopback. | macOS-Bundle.txt, ASAR-offline.txt |
| PDF | Unabhängige Komposition mit versetzten Seitenrahmen, Drehungen, Überlagerungen, Beschneidung, Annotationen und vier kompilierbaren WASM-Modulen. | PDF-unabhaengig.txt |

### Messung am bisherigen Unterrichtsbestand

Bei denselben 248 Projekten benötigte der erste Start mit leerem Profilkatalog 7.087 ms, der erneute Start 516 ms und 429 MiB. In Runde 03 waren es 5.267 ms, 416 ms und 435 MiB. Das Öffnen eines großen Projekts dauerte 1.524 ms nach zuvor 1.447 ms. Die separate Bereitschaftsprüfung arbeitet auf dem geöffneten Projekt. Die Werte stammen aus je einem Lauf pro Stand, auf demselben Linux-Rechner. Dateihashes, weiterer Speicherbedarf und Einzelzeiten stehen in `Katalog-Runde04.json` und `Katalog-Runde03.json`.

Die Produktabnahme auf Apple Silicon, der macOS-Screenshot-Arbeitsablauf an einem Mac, gleichzeitige Bearbeitung auf zwei physischen Macs mit iCloud, echte Kamera- und Mikrofonberechtigungen und die itslearning-Prüfung auf einem Schul-iPad stehen aus. Im zugänglichen Material und in den auffindbaren Projektquellen war kein ausführbarer Savannenruhe-Originalbuild vorhanden. Die Pegelprüfung ist als technischer Test mit virtuellem Eingang ausgewiesen.

Die nachfolgenden Abschnitte halten die Ergebnisse der früheren Entwicklungsrunden fest.

## Entwicklungsrunde 03

Der Ausgangsstand war `0d2fae62f89fb27c0f882929a5f7185b8870a02f`. Auf diesem Stand schlugen NEW-01, NEW-02, NEW-03 und NEW-09 des übergebenen unabhängigen Prüfarchivs fehl. Nach Abschnitt A bestanden alle 26 unabhängigen Dateisystemfälle. Der aktuelle Lauf enthält außerdem Regres­sionen für lokale Sicherung ohne Wiederveröffentlichung, geöffnete Konfliktzweige und wiederholte Metadatenänderungen an einem noch nicht geladenen Projekt. Die Originalfälle verwenden die produktive Speicherimplementierung. Herkunft und Vergleich stehen in `Originaltests.txt`.

### Vergleich im laufenden Electron

Gleicher deterministischer Bestand auf Linux x86-64, CPU AMD EPYC 9V74, Electron 42, virtuelle Anzeige. 240 kleine Projekte und acht Projekte mit PDFs und Bildern, zusammen 72.960.372 Bytes. Vier verschiedene medienreiche Quellen wurden je zweimal eingereiht. Die Zahlen sind Einzelmessungen und keine Laufzeitgarantien. Speicherangaben summieren die Working Sets der Electron-Prozesse.

| Aktion | Ausgangsstand | Mit Katalog |
| --- | ---: | ---: |
| Erster Start mit leerem Profilkatalog | 6.921 ms | 5.267 ms |
| Erneuter Start | 4.218 ms | 416 ms |
| Speicher nach erneutem Start | 921 MiB | 435 MiB |
| Materialbibliothek öffnen | 337 ms | 151 ms |
| Suche in 248 Projekten | 73 ms | 56 ms |
| Großes Projekt öffnen | 649 ms | 1.447 ms |
| Speicher bei offenem großen Projekt | 1.087 MiB | 725 MiB |
| Zum zweiten Projekt wechseln | 293 ms | 426 ms |
| Umbenennen bis zur Autosave-Bestätigung | 357 ms | 282 ms |
| Drei kurze Live-Sitzungen | 165 / 168 / 165 ms | 188 / 180 / 148 ms |
| Platz der lokalen Versionssicherungen | 74.085.489 Bytes | 74.085.639 Bytes |

Vorschauen und Suchmetadaten reduzieren den Bedarf beim Programmstart. Ein erstmals geöffnetes großes Projekt bezahlt die zuvor eingesparte Ladezeit. Für Bild-/PDF-Sicherungen ergab sich praktisch keine Platzersparnis. Die beiden JSON-Messprotokolle enthalten Quellenhashes und Geräteangaben. `tests/kataloglast.mjs` führt denselben Ablauf gegen beide Builds aus.

### Anwendungen und SCORM

Der fachliche Laufzeittest verwendet den vollständigen Sinnblick-Build einschließlich seines Modulwechsels und des Three.js-Augenmodells. Der Test kontrolliert die Dreieckszahl des tatsächlichen Renderers, Interaktion, gemeinsame Ebenen und Trefferprüfung, Folienwechsel und Schließen. `Anwendung-ThreeJS.png` und `Anwendung-Unterricht.webm` zeigen die laufende Anwendung. Der gemessene Prozessspeicher kann nach dem Schließen im Chromium-/GPU-Allocator verbleiben. Das Protokoll weist die tatsächlichen Werte aus. Eine physische Speicherfreigabe in bestimmter Höhe ist daraus nicht ableitbar.

Die Mikrofonprüfung verwendete eine separate Pegelanwendung mit synthetischem Eingang. Das Savannenruhe-Original und ein echtes Unterrichtsmikrofon wurden nicht geprüft. Die eigenständige Kontrastaufgabe wurde in Electron und im lokalen SCORM-Player tatsächlich bedient. Der LMS-Adapter protokolliert Initialisierung und Abschluss. Der Test prüft Paketbestand, Touch, spontanen Text, externe Anfragen und lokale Datenbanken. Der schulische itslearning-Player, WebKit auf dem iPad sowie ein physischer Apple-Silicon-Mac bleiben ausstehende Geräteprüfungen.

Die aktuellen Läufe und Paketprüfungen stehen im Sichtprüfungsarchiv unter **Nachweise**. Das Entwicklungsarchiv enthält eine für Apple Silicon gepackte Anwendung. Paketierung und Strukturprüfung erfolgten unter Linux. Der folgende Bericht dokumentiert die vorherige Messreihe und ihre damaligen Dateinamen.

## Frühere Messreihe zu Folio 0.2.1

Ausgangspunkt der Fehlerkorrektur war der unabhängig geprüfte Stand `75bd5e424522b0d482bbbb66f98f201e7038a4bf`. Für den Migrationstest wurde zusätzlich die frühere Fassung `c299ecb2333b3666676046859873e974ddccb982` gestartet. Die vollständige Kennung der geprüften Lieferfassung steht in jedem ZIP in `COMMIT.txt`. Die Programme liefen auf einem Linux-x86-64-System mit Chromium und Electron. Native Dateidialoge bekamen im automatisierten Test ein temporäres Zielverzeichnis. Alle Prüfmaterialien wurden dort neu angelegt. Die beigefügten Bilder und Videos stammen aus laufenden Programmfenstern.

| Prüfung | Beobachtung und Nachweis |
| --- | --- |
| Upgrade aus der Vorgängerversion | Tatsächliche Electron-Fassung von `c299ecb2` im isolierten Profil gestartet. Beispiel über die Oberfläche umbenannt, einen beschädigten Eintrag hinzugefügt, geschlossen und in Folio 0.2.1 geöffnet. Unveränderten IndexedDB-Ausgangsstand und gespeicherte Rohsicherung vollständig verglichen. Fünf Folien und Bild erhalten, fehlerhafter Eintrag gemeldet. Zweiter Start ohne erneute Migration. `Migration.txt` |
| Kern und Dateisystem | 110 automatisierte Tests einschließlich Migration mit 1 bzw. 180 Projekten, zwölf rotierenden Sicherungen, Rücklesen, gesperrtem Speicherziel, simuliertem ENOSPC, unvollständiger temporärer Datei, beschädigter Sitzung, verschobener Datei und iCloud-Platzhalter. Getrennte lokale Verzeichnisse wurden unabhängig bearbeitet und anschließend zusammengeführt. Beide Revisionen blieben erhalten. Wiederaufnahme einer Live-Sitzung bei inzwischen verändertem Original geprüft. `Kerntests.txt` |
| Validierung | 16 fehlerhafte Projektimporte über den echten Dateieingang abgewiesen. Bereinigtes HTML und SVG nach dem Neustart im gespeicherten Projekt kontrolliert. Beschädigtes Einzelprojekt, zyklische Ordner, fehlende Eltern und ungültige Zuordnungen zusammen mit gesunden Projekten geöffnet. `Validierung.txt` |
| Unterricht | „Wasser untersuchen“ und „Wetterkarten lesen“ über die grafische Oberfläche erstellt. Textabschnitt per Tastatur gewählt und über die Symbolleiste fett formatiert. SVG importiert und zugeschnitten, PDF als Element und als Folie eingesetzt, Form und Timer ergänzt. Verdecktes Objekt über das Kontextmenü ausgewählt. Ausblenden, Einblenden, Kopieren, Einfügen, Rückgängig und Positionseingabe bedient. Nach echtem Prozessneustart blieben Formatierung und neun Folien erhalten. Zehnseitige Unterrichtsfassung gesondert gespeichert. `Unterrichtstest.txt`, `Unterricht-erstellen.webm` |
| Bibliothekstransfer | Ein Projekt über den nativen Speicherdialog exportiert, in einen zweiten Ordner gewechselt, Datei über die Bibliothek importiert und wieder geöffnet. Unabhängige Gesamtsicherung erstellt, über die Oberfläche in einen weiteren Ordner wiederhergestellt und Unterrichtsfassung geöffnet. `Unterricht-bis-Wiederherstellung.webm`, `Beispielbibliothek/`, `Wasser-untersuchen.folio` |
| PDF mit Ebenen | Zwei Quellseiten mit unterschiedlichen Seitenformaten, Text und Vektorflächen, eine mit 90° Seitendrehung. Nach erneutem Druck Text beider Quellseiten und der Folio-Überlagerung mit Poppler extrahiert. Beim Bildvergleich von Editor und gerastertem Export betrug die mittlere Abweichung rund 2,1 von 255 Kanalstufen einschließlich der im Editor sichtbaren Timertasten. Ein separater 4:3-Test verglich gezielt die Farben überlagerter Formen nach einem Ebenenwechsel. `Unterricht-Vektor.pdf`, `Vektor-Vergleich.png`, `Ebenen-4zu3.pdf` |
| Reales Canva-PDF | „Présentation RH“, 11 Seiten, 7.923.556 Bytes, PDF-Metadaten für Creator und Producer jeweils Canva. Seiten 1 und 3 ausgewählt und direkt aus der Bibliothek gedruckt. Originaltext im Export gefunden. SHA-256 der Quelle `6b33f6f7756a65b5e9a99b7e7b996d9b7419b46e593e68e64c8d48409a978bc6`. Git-Blob `fb39d5c24598cc3b4b4442795e01d68fdbdd2026`. [Quelle](https://github.com/NassimEH/Presentation-Femmes-Entreprise) |
| Typografie | Alle acht Familien in Chromium aus lokalen Dateien geladen, darunter reguläre und fette Darstellung mit Umlauten, ß, µ und ±². Griechischen Schriftsatz für STIX geladen. Bestehende Georgia-Auswahl durch Import und Wiederöffnen erhalten. Echter plattformübergreifender Pixelvergleich steht aus. |
| Live und Countdown | Alle drei Abschlussentscheidungen, Referentenfenster, neue Folien, Echtzeit-Resize, wiederholte Touch-Schritte, mindestens 44 CSS-Pixel große Plus-/Minus-Tasten beim aufgeklappten Layout, Ein-/Ausblenden und Sitzung nach Neuladen geprüft. Zwei laufende globale Timer auf eine andere Folie mitgenommen und hinter einem zweiten Browsertab über den Nullpunkt gewartet. Eine Uhr beendet, andere fortgesetzt und zurückgesetzt. `Oberflaechentests.txt`, `Mehrere-Timer.txt`, `Live-Countdown.webm` |
| Desktop und Paket | Das macOS-Anwendungsarchiv `app.asar` mit der versionsgleichen Linux-Electron-Laufzeit gestartet. Lokales Protokoll, PDF-Datei und echtes zweites Fenster geprüft. Unmittelbar nach einem Folienwechsel beendet und den letzten Folienstand nach Prozessende aus der Sitzungsdatei verifiziert. Apple-Silicon-Bundle für macOS ab 12 laut Manifest, ad hoc signiert. SHA-256-Prüfung aller 53.237 signierten Code-Seiten in 15 ARM64-Dateien, Info.plist, Ressourcenverzeichnis und app.asar. `Electron-Test.txt`, `macOS-Bundle.txt` |
| Offline und Kamera | Der entpackte Browserbuild wird mit Python in einem eigenen Linux-Netzwerkraum mit ausschließlich Loopback geprüft. Der Prüfablauf kontrolliert alle Build-Prüfsummen, lokale Schriften, PDF-Worker und WASM. Ergebnis und Commit stehen unter `Offline-Paket.txt`. Der bestehende Kameraprototyp erhielt separat einen synthetischen Videostream. Standbild nach Trennung pixelgleich. `Kameratest.txt` |

Beim Wiederholen des Unterrichtstests fiel eine zeitabhängige Störung beim Druckaufbau auf. Die Druckansicht wird jetzt synchron in das Dokument eingesetzt, bevor Folio auf Bilder und Schriften wartet. Der Test richtet den Speicherdialog vor dem großen Canva-Import ein und prüft anschließend die tatsächlich exportierten Text- und Bildinhalte.

## Unabhängige Regressionen aus Runde 02b

Das übergebene Prüfarchiv dokumentiert den Ausgangsstand `75bd5e42` mit sechs reproduzierten Fehlern. Die 63 Kerntests und 17 Dateisystemtests importieren jetzt die Module dieses Checkouts. Bei DEFECT-03 prüft die vorbereitende Assertion den isolierten ungültigen Eintrag und den konkreten Dateihinweis. Die ursprüngliche Forderung, die Gesamtsicherung zurückzuweisen, bleibt erhalten. Der Node-Testadapter verwendet die gemeinsamen Modellprüfungen, Testfarben und einen Bilddecoder. Die ausgelieferte Electron-Laufzeit verwendet Blink und PDF.js. Das Sichtprüfungspaket enthält das vollständige TAP-Protokoll `Unabhaengige-Dateitests.tap` sowie `Defekte-Medien.txt` und die zugehörige Bildschirmaufnahme.

| Test | Beobachtung am korrigierten Stand |
| --- | --- |
| DEFECT-01 | Bei vorauseilendem Beleg bleibt das lokal verfügbare Projekt zugänglich. Fehlende Nachfolger werden gemeldet. |
| DEFECT-02 | Ein syntaktisch lesbarer, inhaltlich unvollständiger Nachfolger verdrängt seinen gültigen Vorgänger nicht. Im laufenden Electron bleiben die fünf Beispielfolien bei beschädigten PNG- und PDF-Nachfolgern bedienbar. |
| DEFECT-03 | Die Gesamtsicherung lehnt das defekte Projekt ab. Die gesonderte Bergung rekonstruiert das lesbare Material und bewahrt die Originalbytes mit Pfad und Prüfsumme. |
| DEFECT-04 | Eine auf dem zweiten Replikat entstandene Offline-Bearbeitung bleibt nach der gleichzeitigen Löschung erhalten. Folio meldet den Lösch-/Bearbeitungskonflikt. |
| DEFECT-05 | Ein dritter Zweig ändert die Bedeutung einer bereits vergebenen Projekt-ID nicht. Ein zusätzliches Dateisystemexperiment prüft Neustart, Zugriffshistorie, Favorit, kalte Wiederherstellung sowie Weiterbearbeitung und Löschung des einzelnen Zweigs. |
| DEFECT-06 | Ein Fremdverweis verdrängt kein anderes Projekt. Weitere Versuche decken falsche Zweig- und Typangaben und die Fortführung alter Konfliktkopien ab. |

Zusätzlich geprüft wurden eine verspätete Zwischenrevision, die Rückkehr eines alten Projekts nach gültiger Löschung, der Ausfall des lokalen Vorgängers, veränderte Quellen während des Sicherungslaufs ein Ordnerzyklus beim Öffnen der Sicherung sowie der nachträgliche Verlust einer gesunden Datei aus einer bereits erstellten Sicherung. Alle Replikate sind echte getrennte Verzeichnisse auf demselben Linux-Rechner.

## Lastmessung mit Lehrmaterialien

Vier vorbereitete Projekte enthalten insgesamt 40 Folien. Grundlage sind zwei eigenständige Quellen, das elfseitige Canva-Dokument und ein 15-seitiges Informatikglossar. Jede Quelle ist in zwei Unterrichtsfassungen mit unterschiedlichen Seiten enthalten. Eingebettete PDF-Originale, Seitenvorschauen und extrahierte Abbildungen ergeben zusammen 36.461.312 Bytes in den vier Projektdateien. Die Testskripte erzeugen die Sammlung reproduzierbar aus den angegebenen Originaldateien. Die externen Dokumente dienen ausschließlich der lokalen Messung. [Informatikglossar, SHA-256 226ae229…4317203](https://github.com/AllenDowney/ThinkPython2/blob/master/Think%20Python%20Glossary%20by%20Chapter.pdf)

| Messung im Linux-Electron | Ergebnis |
| --- | --- |
| Neuer Prozess bis zur sichtbaren Editorfolie | 3,12 s bei lokal vorliegenden Dateien. Dies ist ein einzelner Prozessstart mit vorhandenem Betriebssystemcache. |
| Summe der Working Sets der Electron-Prozesse | 1.014 MiB beim Öffnen, maximal 1.546 MiB im 200-ms-Abtastraster. Gemeinsam genutzte Seiten können mehrfach enthalten sein. |
| Fünf bestätigte Autosave-Schreibvorgänge eines rund 18,2 MB großen Projekts | 356–449 ms, Median 404 ms. Gemessen vom Aufruf des Desktopadapters bis zur Bestätigung, ohne Eingabe-Verzögerung des Editors. |
| Bibliothek und lokale Versionssicherungen danach | 72.797.135 Bytes im Materialordner, 127.295.223 Bytes in den lokalen Projektständen einschließlich Metadaten. Fünf Revisionsbelege belegen zusammen 2.261 Bytes. |
| Live-Sitzung ohne Inhaltsänderung | Einmalig 99 ms für das Sitzungsdokument mit 18.166.373 Bytes. Zwölf Fortschreibungen benötigen jeweils 2–7 ms, Median 3 ms. Der aktuelle Sitzungsverweis umfasst 698 Bytes. Nach Wiederaufnahme stimmen Dokument und Folienposition. |

`Materiallast.json` enthält Einzelmessungen und Quellenprüfsummen. Zum Wiederholen mit Electron, Python und PyMuPDF `node tests/materialbestand.mjs FOTO-PDF GLOSSAR-PDF` aufrufen. Der gemeinsame Leser merkt sich erfolgreiche Decodierungen über Inhaltsprüfsummen. Die Bibliothek hält für abgelöste Fassungen im Lesecache nur die Metadaten. Der gemessene Speicherbedarf bei einem überschaubaren Bestand begründet die Priorität für bedarfsgesteuertes Projektladen und binäre Medien. Eine praktische Belastungsgrenze auf dem MacBook Air M1 oder bei mehreren Gigabyte ist noch offen.

## Folienfläche

Die Folie wurde bei automatischer Einpassung in CSS-Pixeln gemessen. Die Spalte für `c299ecb2` stammt aus dem damaligen Sichtprüfungspaket. „Nachher“ enthält aktuelle Laufzeitaufnahmen. Die Figur „Licht und Schatten“ bleibt vollständig sichtbar. Die beiden kleineren Fenster öffnen die rechte Leiste eingeklappt. Auf dem großen Desktop misst sie 218 Pixel, der Filmstreifen 76 Pixel. Dark Mode verändert die Oberfläche und erhält die Farben der Folie.

| Fenster | c299ecb2 | Folio 0.2.1 |
| --- | --- | --- |
| 1440 × 900 | 1186 × 667 | 1186 × 667 |
| 1280 × 800 | 1030 × 579 | 1030 × 579 |
| 1024 × 768 | 998 × 561 | 998 × 561 |
| 820 × 620 | 800 × 450 | 800 × 450 |

## Nachstellen

Nach `npm ci` und `npm run build` die Tests aus der README ausführen. Für Electron unter Linux ist eine grafische Sitzung erforderlich. `ELECTRON_PATH` kann die Electron-Binärdatei vorgeben. Die Option `FOLIO_CONTAINER_TEST=1` ist für den isolierten Testcontainer bestimmt. Für die PDF-Pixelprüfung werden Poppler, Python und Pillow benötigt, für die Videos FFmpeg. Mit `FOLIO_CANVA_PDF` auf die oben identifizierte Quelldatei erweitert sich `npm run test:roundtrip` um den Canva-Rundlauf. Für `npm run test:migration` verweist `FOLIO_LEGACY_APP` auf einen separat gebauten Checkout von `c299ecb2`. Der Start des ausgelieferten Browsers ist in `START.md` des Browserpakets beschrieben.

## Abnahme auf Geräten

Der Start und die Installation des Mac-Bundles, Gatekeeper, Ruhezustand und tatsächliche Konfliktlieferung von iCloud Drive benötigen Apple-Hardware. Der Linux-Cross-Build unterstützt den zusätzlichen macOS-ASAR-Integritätsdigest im Electron Framework nicht. Das Bundle hat eine Ad-hoc-Signatur. Eine kostenpflichtige Developer-ID oder Apple-Notarisierung war nicht Bestandteil des Builds. Die Laufzeitwarnung von Poppler über einen nicht beschreibbaren Fontconfig-Cache steht im vollständigen Testprotokoll. Seitenvergleich und Textextraktion liefen durch.

Ein physisches Smartboard, Beamer, Zwei-Monitor-Vollbild, Unterrichtslautstärke, echter Stromausfall und die Bedienung durch eine bisher unbeteiligte Lehrkraft stehen aus. Die Tests simulierten Dateilieferung, Platzhalter und Schreibfehler kontrolliert. Sie belegen keine erfolgreiche iCloud-Synchronisierung zwischen echten Macs. Das reale Canva-Muster deckt einen Exporttyp ab. PDF-Annotationen, Sonderfarbräume, Transparenz, riesige Medienbestände und entfernte Provider-Volumes benötigen ein umfangreicheres Prüfkorpus. Die schulische itslearning-Erprobung auf realen iPads steht ebenfalls aus. [SCORM-Testplan](SCORM.md)

Die physische Ablage aus einem Finder-Fenster bleibt auf Wunsch des Nutzers offen. Die macOS-Bedienungshilfen wurden dafür weder aktiviert noch geändert.
