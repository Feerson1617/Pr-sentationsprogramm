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
import {
  acquireVideo,
  discoverVideoInputs,
  videoInputs,
  optimizeVideo,
  renderCrop,
  stopVideo,
  frameHistory,
  sensorPhoto,
  cameraView,
} from "./capture";
export type FrozenView = {
  frame: HTMLCanvasElement;
  zoom: number;
  angle: number;
  x: number;
  y: number;
};
export function DocumentCamera({
  adopt,
  visible = true,
  memory,
  id,
}: {
  adopt?: (
    data: string,
    view?: ReturnType<typeof cameraView>,
    aspect?: number,
  ) => void;
  visible?: boolean;
  memory?: Map<string, FrozenView>;
  id?: string;
}) {
  const video = useRef<HTMLVideoElement>(null),
    output = useRef<HTMLCanvasElement>(null),
    stream = useRef<MediaStream | null>(null),
    epoch = useRef(0),
    history = useRef<ReturnType<typeof frameHistory> | null>(null);
  const [paused, setPaused] = useState(false),
    [quality, setQuality] = useState("");
  const [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [frame, setFrame] = useState<HTMLCanvasElement | null>(
      () => memory?.get(id ?? "")?.frame ?? null,
    );
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]),
    [device, setDevice] = useState(""),
    [settings, setSettings] = useState(false),
    [searching, setSearching] = useState(false);
  const [zoom, setZoom] = useState(memory?.get(id ?? "")?.zoom ?? 1),
    [angle, setAngle] = useState(memory?.get(id ?? "")?.angle ?? 0),
    [x, setX] = useState(memory?.get(id ?? "")?.x ?? 50),
    [y, setY] = useState(memory?.get(id ?? "")?.y ?? 50);
  function showQuality() {
    const v = video.current,
      actual = stream.current?.getVideoTracks()[0]?.getSettings();
    if (v?.videoWidth)
      setQuality(
        [
          v.videoWidth + " × " + v.videoHeight,
          actual?.frameRate ? Math.round(actual.frameRate) + " Bilder/s" : "",
        ]
          .filter(Boolean)
          .join(" · "),
      );
  }
  useEffect(() => {
    if (!memory || !id || busy) return;
    if (frame) memory.set(id, { frame, zoom, angle, x, y });
    else memory.delete(id);
  }, [memory, id, frame, zoom, angle, x, y, busy]);
  function release() {
    ++epoch.current;
    history.current?.stop();
    history.current = null;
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
      void videoInputs()
        .then((list) => {
          // Unprivileged enumeration can return a single unnamed device.
          // Keep the authorized list until we can replace it with named inputs.
          if (mounted && list.some((input) => input.deviceId && input.label))
            setDevices(list);
        })
        .catch(() => {});
    update();
    navigator.mediaDevices.addEventListener("devicechange", update);
    window.addEventListener("focus", update);
    return () => {
      mounted = false;
      navigator.mediaDevices.removeEventListener("devicechange", update);
      window.removeEventListener("focus", update);
    };
  }, [!!adopt, active, settings]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);
  function stop() {
    release();
    setActive(false);
    setPaused(false);
    setBusy(false);
    setSearching(false);
  }
  async function listInputs() {
    const current = epoch.current;
    setError("");
    setSearching(true);
    try {
      const inputs = await discoverVideoInputs();
      if (current !== epoch.current) return;
      setDevices(inputs);
      if (!inputs.some((d) => d.deviceId === device)) setDevice("");
      if (!inputs.some((d) => d.deviceId && d.label))
        setError(
          "macOS meldet keine auswählbare Kamera. Bitte Verbindung und Kamerafreigabe prüfen.",
        );
    } catch (e) {
      if (current === epoch.current)
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (current === epoch.current) setSearching(false);
    }
  }
  async function start(id: string) {
    stop();
    const current = epoch.current;
    setError("");
    setBusy(true);
    try {
      const next = await acquireVideo(id, (inputs) => {
        if (
          epoch.current === current &&
          inputs.some((input) => input.deviceId && input.label)
        )
          setDevices(inputs);
      });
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
            const c = history.current?.best();
            stop();
            if (c) setFrame(c);
            setError("Kamera getrennt.");
          }
        },
        { once: true },
      );
      video.current.srcObject = next;
      await video.current.play();
      if (epoch.current !== current) return;
      history.current = frameHistory(video.current, track, (still) => {
        if (stream.current !== next) return;
        setPaused(!!still);
        setFrame(still);
      });
      showQuality();
      void optimizeVideo(track).then(() => {
        if (epoch.current === current) showQuality();
      });
      setDevice(track.getSettings().deviceId ?? id);
      setActive(true);
      setFrame(null);
      setZoom(1);
      setAngle(0);
      setX(50);
      setY(50);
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
  async function freeze() {
    const v = video.current,
      track = stream.current?.getVideoTracks()[0];
    if (!active || !v || !track) return;
    const frames = history.current;
    const c = frames?.freeze();
    if (!frames || !c) return;
    // Detach the selected canvas before awaiting an optional sensor photo.
    // Nothing from this track may mutate it during the asynchronous capture.
    frames.stop();
    const gen = epoch.current;
    // Keep an immediate preview. Its sensor replacement may arrive later.
    // Until the track has stopped the crop and angle are not final.
    setFrame(c);
    setSettings(false);
    setBusy(true);
    let photo: HTMLCanvasElement | null = null;
    if (!paused)
      photo = await Promise.race([
        sensorPhoto(track, c).catch(() => null),
        new Promise<null>((r) => setTimeout(() => r(null), 550)),
      ]);
    if (gen !== epoch.current) return;
    stop();
    setFrame(photo && frames.accepts(photo) ? photo : c);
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
      <video
        ref={video}
        onResize={showQuality}
        hidden={!active || !!frame}
        muted
        playsInline
      />
      {(active || frame) && (
        <small className="camera-on" title={quality}>
          {busy && active && frame ? "Standbild wird vorbereitet …" : frame || paused ? "Kamera angehalten" : "Kamera aktiv"}
        </small>
      )}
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
        {!active && (
          <button
            disabled={busy || searching}
            title="Livebild starten"
            onClick={() =>
              active ? (setFrame(null), setSettings(false)) : void start(device)
            }
          >
            <Play />
          </button>
        )}
        {active && (!frame || paused) && (
          <button disabled={busy} title="Bild einfrieren" onClick={freeze}>
            <Scan />
          </button>
        )}
        {(active || busy) && (
          <button title="Livebild beenden" onClick={stop}>
            <Square />
          </button>
        )}
        {frame && !busy && (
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
                if (!frame || !output.current) return;
                const c = angle ? document.createElement("canvas") : frame;
                if (angle) renderCrop(c, frame, 1, angle, 50, 50);
                adopt(
                  c.toDataURL("image/png"),
                  zoom === 1 ? undefined : cameraView(zoom, angle, x, y),
                  output.current.width / output.current.height,
                );
              }}
            >
              <ImageIcon />
            </button>
          </>
        )}
        {(frame || devices.length > 0 || window.folioDesktop?.camera) && (
          <button
            title="Kamera und Bildausschnitt"
            disabled={busy}
            aria-expanded={settings}
            onClick={() => setSettings((v) => !v)}
          >
            <SlidersHorizontal />
          </button>
        )}
        {settings && !busy && (
          <div className="camera-options">
            {!active && window.folioDesktop?.camera && (
              <button
                disabled={busy || searching}
                onClick={() => void listInputs()}
              >
                {searching
                  ? "Videoeingänge werden gesucht …"
                  : "Videoeingänge anzeigen"}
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
