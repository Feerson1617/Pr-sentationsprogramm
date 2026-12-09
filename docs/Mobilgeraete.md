# Dokumentenkamera und Fernbedienung

## Lokale Kamera am Mac

Apples Integrationskamera kann ein kompatibles iPhone als vom Mac angebotene Kamera bereitstellen. Electron kann nach der Berechtigungsabfrage verfügbare Videoeingänge auflisten und einen ausgewählten Eingang über `getUserMedia` öffnen. Die tatsächliche Verfügbarkeit hängt von Gerät, Betriebssystem, Apple-Konto und den Integrationskamera-Einstellungen ab. Für ein späteres App-Paket mit Kameraunterstützung gehören die macOS-Kamerabeschreibung und die passenden Berechtigungen in das Paket. [Apple – Integrationskamera](https://support.apple.com/de-de/102546)

Unter `prototypes/kamera` liegt ein eigenständiger Browserprototyp. Im Repository mit `python3 -m http.server 4210 --bind 127.0.0.1 --directory prototypes/kamera` starten und die lokale Seite auf Port 4210 öffnen. Die Kamera wird erst durch „Kamera starten“ angefordert. „Bild einfrieren“ kopiert den aktuellen Frame auf ein Canvas im Arbeitsspeicher. „Übertragung beenden“ stoppt sämtliche Tracks. Das Canvas bleibt sichtbar. Erst „Standbild speichern“ erzeugt auf ausdrückliche Anforderung eine PNG-Datei.

## Browserkamera auf iPad oder iPhone

Der geplante Empfänger auf dem Mac erzeugt ein kurzlebiges, einmaliges Sitzungstoken. Ein QR-Code führt zum lokalen HTTPS-Endpunkt. Die Lehrkraft bestätigt das anfragende Gerät auf dem Mac. Safari benötigt einen vertrauenswürdigen sicheren Kontext für die Kamerafreigabe. Die Localhost-Ausnahme auf dem Mac gilt auf einem anderen Gerät im LAN nicht. Für verwaltete Schulgeräte kommen eine von der Schule ausgestellte Zertifikatskette und ein auflösbarer lokaler DNS-Name infrage. [MDN – getUserMedia und sichere Kontexte](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

Ein lokaler Signalisierungsdienst vermittelt Angebot, Antwort und ICE-Kandidaten für WebRTC. Für eine strikt lokale Verbindung werden zunächst nur direkte ICE-Kandidaten zugelassen. Client-Isolation im WLAN, getrennte VLANs, unterbundene Multicast-Namensauflösung oder blockierte UDP-Verbindungen können diese Verbindung verhindern. Eine Fehlermeldung soll in diesem Fall die lokale Kamera als Option benennen. Es erfolgt keine automatische Übertragung an externe Relay-Dienste. [MDN – WebRTC-Verbindungsaufbau](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity)

Nach Freigabe übernimmt das spätere Widget einen flüchtigen Videostream. Beim Einfrieren hält der Empfänger den Frame selbst, sodass das Mobilgerät getrennt werden kann. Zoom, Zuschnitt, Rotation und Markierungen beziehen sich auf die Empfängerfläche. Erst „Als Bild übernehmen“ kopiert das Ergebnis in die Medientabelle des Projekts. Bei Gerätewechsel oder Trennung werden Tracks, Tokens und Verbindungen geschlossen. Eine Fernbedienung kann denselben Freigabedialog verwenden und erhält nur explizit erlaubte Navigationsbefehle.

## Nächster Gerätetest

Zuerst die lokale Aufnahme mit Integrationskamera prüfen. Danach HTTPS-Vertrauen, Kamerafreigabe und direkte Peer-Verbindung auf einem verwalteten iPad und einem privaten iPhone im Schulnetz testen. Anschließend WLAN-Trennung, Gerätesperre und Widerruf erproben. Der isolierte Prototyp deckt Aufnahme und flüchtiges Standbild ab. QR-Kopplung, WebRTC-Transport, Fernsteuerung und Einbettung in den Editor stehen im Entwicklungsplan.


## iPad als Präsentationsgerät

Geplant ist ein schlanker Folio-Player. Eine Lehrkraft erstellt das portable Projekt auf dem Mac, überträgt es beispielsweise per AirDrop und öffnet es im Player. Versionsprüfung, Medien und die Komponenten der einheitlichen Live-Präsentation sollen wiederverwendet werden. GitHub Pages kann perspektivisch die installierbare Hülle bereitstellen. Für den Offlinebetrieb sind ein versionsgebundener Service-Worker-Cache, lokaler Dateiimport und Tests der WebKit-Speicherbereinigung erforderlich. Ein vollständiger iPad-Editor, eine native iPad-App, Bibliothekssynchronisierung mit dem iPad und eigene Verwaltungsbildschirme gehören gemäß Auftrag 02 nicht zum aktuellen Produktumfang. Der Kamera- und Fernbedienungsplan für iPhones und Schul-iPads gilt weiterhin.
