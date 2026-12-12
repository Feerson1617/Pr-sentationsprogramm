# Dokumentenkamera und Mobilgeräte

## Kamera am Mac

Im Editor oder in der laufenden Live-Präsentation **Einfügen → Kamera** öffnen und am Kameraobjekt **Livebild starten** wählen. Folio fragt ausdrücklich nach der Kamerafreigabe. macOS kann zusätzlich seine Systemfreigabe anfordern. Nach dem Start lässt sich unter **Kamera und Bildausschnitt** zwischen angebotenen Videoeingängen wechseln. Ein geeignetes eigenes iPhone kann macOS als Integrationskamera bereitstellen. Das Angebot hängt von Hardware, Systemversion und Apple-Einstellungen ab. [Apple – Integrationskamera](https://support.apple.com/de-de/102546)

**Bild einfrieren** übernimmt einen Frame in den Arbeitsspeicher. Danach kann die Übertragung beendet oder das Gerät getrennt werden. Das Standbild lässt sich drehen, vergrößern und mit den beiden Ausschnittreglern positionieren. **Als Bild übernehmen** fügt das Originalbild mit einem nichtdestruktiven Ausschnitt ein. Die digitale Tafel bleibt für Anmerkungen zuständig. Ein neuer Live-Start wechselt zurück zur Aufnahme. Ein Folienwechsel gibt einen laufenden Kameratrack frei. Ein vorhandenes Standbild bleibt für dieses Kameraobjekt innerhalb der Sitzung erhalten. Beim Sitzungsende wird es freigegeben. [Gerätetest für die iPhone-Pause](Kamera-Erprobung.md)

## Getrennter Mobilgeräteprototyp

Für ein fremdes iPhone oder Schul-iPad liegt unter `prototypes/mobilkamera` ein lokaler HTTPS-Empfänger mit Signalisierung und einer mobilen Senderseite. Er läuft unabhängig von Folio. Auf dem Rechner werden Python 3, die lokale Bibliothek libqrencode und ein bereits auf beiden Geräten vertrauenswürdiges Zertifikat samt Schlüssel benötigt. Das Zertifikat muss den lokalen DNS-Namen abdecken. Der Mobilbrowser benötigt keine Installation. Der Beispielname und die Bindeadresse sind durch die schulisch vorgesehenen Werte zu ersetzen.

```sh
python3 prototypes/mobilkamera/server.py --bind 192.168.1.20 \
  --origin https://folio.schule.example:8443 --cert schule-kette.pem --key folio.pem
```

1. Die im Terminal angezeigte private Lehrkraft-Adresse auf dem Mac öffnen. **Gerät einladen** zeigt einen zwei Minuten gültigen QR-Code.
2. QR-Code mit dem Mobilgerät scannen und **Verbindung anfragen** wählen. Beide Seiten zeigen einen Vergleichscode. Die Lehrkraft vergleicht ihn und wählt **Gerät zulassen**. **Verbindung beenden** verwirft die Anfrage.
3. Auf dem Mobilgerät **Kamera freigeben** wählen und die Browserabfrage bestätigen. Die Signalisierung hält das WebRTC-Angebot und die Antwort im Arbeitsspeicher. Bilddaten fließen über die direkte Peer-Verbindung. Die Konfiguration verwendet lokale Kandidaten und keine externen STUN- oder TURN-Dienste.
4. Am Mac **Bild einfrieren** wählen. Das Canvas bleibt nach **Verbindung beenden** sichtbar. Eine neue Einladung ersetzt die vorherige. Schließen der Ansicht gibt Verbindungen und Tracks frei.

Ein einmal beanspruchter Einladungslink ist verbraucht. Lehrkraft- und Einladungsschlüssel stehen im URL-Fragment und werden beim Öffnen aus der Adresszeile entfernt. Sitzungsdaten und Videobilder werden vom Dienst ausschließlich im Arbeitsspeicher gehalten. Der Prototyp startet manuell. Er öffnet keinen Dienst beim Folio-Start.

## Ausstehende Geräteabnahme

Der Cloud-Lauf prüfte Einladung, QR-Grafik und Freigaben in zwei getrennten Chromium-Kontexten. Die verwaltete Richtlinie für WebRTC verhinderte direkte UDP-Kandidaten. Folio gab den Videoeingang frei und zeigte die lokale Kamera als Alternative an. Bildtransport und Standbilderhalt über die mobile Peer-Verbindung sind damit noch offen. Der lokale Kameraweg mit simuliertem Gerät bestand den getrennten Standbildtest.

Echte integrierte, USB- und Apple-Integrationskameras auf Apple Silicon prüfen. Für den Mobilweg Zertifikatsvertrauen, direkte Erreichbarkeit beider Geräte, Safari-Kamerafreigabe, Gerätesperre, Trennen und lokalen Standbilderhalt im Schul-WLAN protokollieren. WLAN-Client-Isolation, MDM, gesperrtes UDP oder fehlende DNS-Auflösung können den Direktbetrieb ausschließen. In diesem Fall bleibt die vom Mac bereitgestellte Kamera der verfügbare Unterrichtsweg. Eine Mobilgeräte-Fernbedienung bleibt eine spätere Erweiterung. [SCORM-Pilot für das Schul-iPad](SCORM.md)

## Runde 07

Auf dem MacBook Air M1 wurde die eingebaute FaceTime-HD-Kamera in der gebauten App ausdrücklich ausgewählt. Sie lieferte 640 × 480 Pixel ohne Audiotrack. Nach Beenden war der Track freigegeben. Es wurde kein Kamerabild gespeichert. Geräteauflistung und Aktivierung sind getrennt. Das Einfrieren beendet die Übertragung. Die echte USB-/Integrationskamera und die Übertragung zwischen zwei physischen Geräten bleiben offen.
