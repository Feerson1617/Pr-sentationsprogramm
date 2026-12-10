import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Camera,
  Play,
  Square,
  Image as ImageIcon,
  Scan,
  RotateCw,
  SlidersHorizontal,
} from "lucide-react";
import { acquireVideo, renderCrop, stopVideo } from "./capture";
export function DocumentCamera({
  adopt,
  visible = true,
}: {
  adopt?: (data: string) => void;
  visible?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null),
    output = useRef<HTMLCanvasElement>(null),
    stream = useRef<MediaStream | null>(null),
    epoch = useRef(0);
  const [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [frame, setFrame] = useState<HTMLCanvasElement | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]),
    [device, setDevice] = useState(""),
    [settings, setSettings] = useState(false);
  const [zoom, setZoom] = useState(1),
    [angle, setAngle] = useState(0),
    [x, setX] = useState(50),
    [y, setY] = useState(50);
  function release() {
    ++epoch.current;
    stopVideo(stream.current);
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }
  useEffect(() => {
    window.addEventListener("pagehide", release);
    return () => {
      release();
      window.removeEventListener("pagehide", release);
    };
  }, []);
  useEffect(() => {
    if (!adopt || !navigator.mediaDevices) return;
    let mounted = true;
    const update = () =>
      void navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (mounted) setDevices(list.filter((d) => d.kind === "videoinput"));
        })
        .catch(() => {});
    update();
    navigator.mediaDevices.addEventListener("devicechange", update);
    return () => {
      mounted = false;
      navigator.mediaDevices.removeEventListener("devicechange", update);
    };
  }, [!!adopt, active]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);
  function stop() {
    release();
    setActive(false);
    setBusy(false);
  }
  async function listInputs() {
    const current = epoch.current,
      api = window.folioDesktop?.camera;
    setError("");
    let grant: string | undefined;
    try {
      grant = await api?.acquire();
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput",
      );
      if (current !== epoch.current) return;
      setDevices(inputs);
      if (!inputs.some((d) => d.deviceId === device)) setDevice("");
      if (!inputs.some((d) => d.deviceId && d.label))
        setError(
          "Keine benannte Kamera verfügbar. Bitte Anschluss und macOS-Freigabe prüfen.",
        );
    } catch (e) {
      if (current === epoch.current)
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (grant) await api?.release(grant);
    }
  }
  async function start(id: string) {
    stop();
    const current = epoch.current;
    setError("");
    setBusy(true);
    try {
      const next = await acquireVideo(id);
      if (epoch.current !== current || !video.current) {
        stopVideo(next);
        return;
      }
      stream.current = next;
      const track = next.getVideoTracks()[0];
      track.addEventListener(
        "ended",
        () => {
          if (stream.current === next) {
            stop();
            setError("Kamera getrennt.");
          }
        },
        { once: true },
      );
      video.current.srcObject = next;
      await video.current.play();
      if (epoch.current !== current) return;
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput",
      );
      if (epoch.current !== current) return;
      setDevices(inputs);
      setDevice(track.getSettings().deviceId ?? id);
      setActive(true);
      setFrame(null);
      setSettings(false);
    } catch (e) {
      if (epoch.current === current) {
        stop();
        if (
          e instanceof DOMException &&
          [
            "NotFoundError",
            "OverconstrainedError",
            "NotReadableError",
          ].includes(e.name)
        ) {
          setDevice("");
          setSettings(true);
          setError(
            "Kamera nicht verfügbar. Anschluss prüfen oder einen anderen Videoeingang wählen.",
          );
        } else setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (epoch.current === current) setBusy(false);
    }
  }
  function freeze() {
    const v = video.current;
    if (!active || !v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    stop();
    setFrame(c);
    setZoom(1);
    setAngle(0);
    setX(50);
    setY(50);
    setSettings(false);
    setError("");
  }
  useLayoutEffect(() => {
    if (frame && output.current)
      renderCrop(output.current, frame, zoom, angle, x, y);
  }, [frame, zoom, angle, x, y]);
  if (!adopt)
    return (
      <div className="camera-poster">
        <Camera />
        <span>Dokumentenkamera</span>
      </div>
    );
  return (
    <div className="document-camera">
      <video ref={video} hidden={!active || !!frame} muted playsInline />
      {active && <small className="camera-on">Kamera aktiv</small>}
      {frame && <canvas ref={output} aria-label="Flüchtiges Standbild" />}
      {!active && !frame && (
        <div className="camera-poster">
          <Camera />
          <span>Dokumentenkamera</span>
        </div>
      )}
      <div
        className="camera-tools"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {(!active || frame) && (
          <button
            disabled={busy}
            title="Livebild starten"
            onClick={() =>
              active ? (setFrame(null), setSettings(false)) : void start(device)
            }
          >
            <Play />
          </button>
        )}
        {active && !frame && (
          <button title="Bild einfrieren" onClick={freeze}>
            <Scan />
          </button>
        )}
        {(active || busy) && (
          <button title="Livebild beenden" onClick={stop}>
            <Square />
          </button>
        )}
        {frame && (
          <>
            <button
              title="Standbild drehen"
              onClick={() => setAngle((a) => (a + 1) % 4)}
            >
              <RotateCw />
            </button>
            <button
              title="Als Bild übernehmen"
              onClick={() => {
                if (output.current)
                  adopt(output.current.toDataURL("image/png"));
              }}
            >
              <ImageIcon />
            </button>
          </>
        )}
        {(frame || devices.length > 0 || window.folioDesktop?.camera) && (
          <button
            title="Kamera und Bildausschnitt"
            aria-expanded={settings}
            onClick={() => setSettings((v) => !v)}
          >
            <SlidersHorizontal />
          </button>
        )}
        {settings && (
          <div className="camera-options">
            {!active && window.folioDesktop?.camera && (
              <button onClick={() => void listInputs()}>
                Videoeingänge anzeigen
              </button>
            )}
            {devices.length > 0 && (
              <label>
                Kamera
                <select
                  value={device}
                  onChange={(e) => {
                    setDevice(e.target.value);
                    if (active) void start(e.target.value);
                  }}
                >
                  <option value="">Standardkamera</option>
                  {devices
                    .filter((d) => d.deviceId)
                    .map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || "Kamera " + (i + 1)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {frame && (
              <>
                <label>
                  Vergrößerung
                  <input
                    type="range"
                    min="1"
                    max="4"
                    step=".1"
                    value={zoom}
                    onChange={(e) => setZoom(+e.target.value)}
                  />
                </label>
                {zoom > 1 && (
                  <>
                    <label>
                      Ausschnitt horizontal
                      <input
                        type="range"
                        value={x}
                        onChange={(e) => setX(+e.target.value)}
                      />
                    </label>
                    <label>
                      Ausschnitt vertikal
                      <input
                        type="range"
                        value={y}
                        onChange={(e) => setY(+e.target.value)}
                      />
                    </label>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {error && <small role="status">{error}</small>}
    </div>
  );
}
