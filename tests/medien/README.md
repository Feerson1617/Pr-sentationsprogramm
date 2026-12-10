# Synthetische Testmedien

Beide Dateien wurden für Folio mit FFmpeg erzeugt. Sie enthalten keine Kameraaufnahme, keine Stimme und kein fremdes Unterrichtsmaterial.

```sh
ffmpeg -f lavfi -i testsrc2=size=160x90:rate=12 -t 12 -c:v libx264 -pix_fmt yuv420p -crf 35 -movflags +faststart Bewegung.mp4
ffmpeg -f lavfi -i sine=frequency=330:sample_rate=11025 -t 2 Ton.wav
```
