// Device acquisition is isolated from the slide model and the printable renderer.
export async function videoInputs() {
  return (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === "videoinput",
  );
}
export async function acquireVideo(
  deviceId: string,
  onInputs?: (inputs: MediaDeviceInfo[]) => void,
) {
  const adapter = window.folioDesktop?.camera;
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error(
      "Die Kamera benötigt eine lokale oder vertrauenswürdige HTTPS-Ansicht.",
    );
  const grant = await adapter?.acquire();
  let stream: MediaStream | undefined;
  try {
    // Let macOS start the requested camera in its default mode. Negotiate
    // higher quality on the running track so a device can keep its working mode.
    stream = await openVideo(deviceId);
    if (onInputs) await videoInputs().then(onInputs, () => {});
    return stream;
  } finally {
    if (grant) {
      try {
        await adapter!.release(grant);
      } catch (error) {
        stopVideo(stream ?? null);
        throw error;
      }
    }
  }
}
export async function optimizeVideo(track: MediaStreamTrack) {
  let caps: MediaTrackCapabilities | undefined;
  try {
    caps = track.getCapabilities?.();
  } catch {
    /* Optional device information. */
  }
  try {
    await track.applyConstraints?.({
      width: { ideal: Math.min(3840, caps?.width?.max ?? 3840) },
      height: { ideal: Math.min(2160, caps?.height?.max ?? 2160) },
      frameRate: { ideal: Math.min(30, caps?.frameRate?.max ?? 30) },
    });
  } catch {
    // Keep the working stream if the device declines the preferred mode.
  }
}
function openVideo(deviceId = "") {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: deviceId ? { deviceId: { exact: deviceId } } : true,
  });
}
export async function discoverVideoInputs() {
  const adapter = window.folioDesktop?.camera;
  const grant = await adapter?.acquire();
  let probe: MediaStream | null = null;
  try {
    const inputs = await videoInputs();
    if (!adapter || inputs.some((device) => device.deviceId && device.label))
      return inputs;
    // Chromium can withhold names until a video track has actually opened.
    // This probe runs only on the explicit search and never captures audio.
    probe = await openVideo();
    return await videoInputs();
  } finally {
    stopVideo(probe);
    if (grant) await adapter!.release(grant);
  }
}
export function stopVideo(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}
export function renderCrop(
  canvas: HTMLCanvasElement,
  frame: HTMLCanvasElement,
  zoom: number,
  angle: number,
  x: number,
  y: number,
) {
  const w = Math.max(1, Math.round(frame.width / zoom)),
    h = Math.max(1, Math.round(frame.height / zoom)),
    turn = angle % 2;
  canvas.width = turn ? h : w;
  canvas.height = turn ? w : h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Standbild konnte nicht angezeigt werden.");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((angle * Math.PI) / 2);
  ctx.drawImage(
    frame,
    ((frame.width - w) * x) / 100,
    ((frame.height - h) * y) / 100,
    w,
    h,
    -w / 2,
    -h / 2,
    w,
    h,
  );
}
export function currentFrame(v: HTMLVideoElement, reuse?: HTMLCanvasElement) {
  if (!v.videoWidth || !v.videoHeight || v.readyState < 2) return null;
  const c = reuse ?? document.createElement("canvas");
  if (c.width !== v.videoWidth) c.width = v.videoWidth;
  if (c.height !== v.videoHeight) c.height = v.videoHeight;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(v, 0, 0);
  return c;
}
// Some Continuity Camera devices keep emitting the same defocused image at
// full resolution and normal frame rate instead of muting the track. Judge a
// candidate BEFORE recycling the last good source. Only the probe is reduced.
function detailProbe() {
  const c = document.createElement("canvas");
  const w = (c.width = 320),
    h = (c.height = 180);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  let previous: Uint8ClampedArray | undefined;
  return (source: HTMLCanvasElement) => {
    ctx.drawImage(source, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let score = 0,
      difference = 0,
      count = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        // Ignore a central pause glyph. Cap isolated edges.
        if (x > 118 && x < 202 && y > 48 && y < 132) continue;
        const i = 4 * (y * w + x) + 1;
        score += Math.min(
          96,
          Math.abs(
            4 * data[i] -
              data[i - 4] -
              data[i + 4] -
              data[i - 4 * w] -
              data[i + 4 * w],
          ),
        );
        if (previous) difference += Math.abs(data[i] - previous[i]);
        count++;
      }
    }
    previous = data;
    return { score: score / count, change: difference / count };
  };
}
export function frameHistory(
  v: HTMLVideoElement,
  track: MediaStreamTrack,
  onHold: (frame: HTMLCanvasElement | null) => void,
) {
  const probe = detailProbe();
  let best: HTMLCanvasElement | undefined, spare: HTMLCanvasElement | undefined;
  let reference = 0,
    time = -1,
    last = performance.now(),
    held = false;
  let soft = 0,
    changing = 0,
    muted = track.muted;
  function show(hold: boolean) {
    if (hold === held || (hold && !best)) return;
    held = hold;
    onHold(hold ? best! : null);
  }
  function sample() {
    if (muted || track.muted || track.readyState === "ended") return;
    const now = performance.now();
    if (v.currentTime === time || !v.videoWidth || v.readyState < 2) {
      if (now - last > 650) show(true);
      return;
    }
    const candidate = currentFrame(v, spare);
    if (!candidate) return;
    time = v.currentTime;
    last = now;
    const { score, change } = probe(candidate);
    // Compare against a recent sharp observation, never against a sequence
    // of progressively softer rejected samples. Changing scenes can establish
    // a new baseline. A repeated replacement frame never expires the reserve.
    if (
      best &&
      (score < reference * 0.48 || (soft && score < reference * 0.65))
    ) {
      soft++;
      changing = change > 0.35 ? changing + 1 : 0;
      if (changing < 4) {
        spare = candidate;
        if (soft >= 2 && !changing) show(true);
        return;
      }
    }
    reference = soft ? score : Math.max(score, reference * 0.85);
    soft = changing = 0;
    show(false);
    spare = best;
    best = candidate;
  }
  const pause = () => {
    muted = true;
    show(true);
  };
  const resume = () => {
    muted = false;
  };
  track.addEventListener("mute", pause);
  track.addEventListener("unmute", resume);
  sample();
  const timer = setInterval(sample, 180);
  return {
    best: () => best,
    freeze() {
      if (!held) sample();
      return best;
    },
    accepts(photo: HTMLCanvasElement) {
      return (
        !held &&
        !muted &&
        !track.muted &&
        !soft &&
        probe(photo).score >= reference * 0.65
      );
    },
    stop() {
      clearInterval(timer);
      track.removeEventListener("mute", pause);
      track.removeEventListener("unmute", resume);
      spare = undefined;
    },
  };
}
type PhotoDevice = {
  getPhotoCapabilities(): Promise<{
    imageWidth?: { max: number };
    imageHeight?: { max: number };
  }>;
  takePhoto(settings: {
    imageWidth: number;
    imageHeight: number;
  }): Promise<Blob>;
};
export async function sensorPhoto(
  track: MediaStreamTrack,
  frame: HTMLCanvasElement,
) {
  const Api = (
    window as Window & {
      ImageCapture?: new (track: MediaStreamTrack) => PhotoDevice;
    }
  ).ImageCapture;
  if (!Api) return null;
  const camera = new Api(track),
    caps = await camera.getPhotoCapabilities(),
    w = caps.imageWidth?.max ?? 0,
    h = caps.imageHeight?.max ?? 0;
  if (
    w <= frame.width ||
    h <= frame.height ||
    Math.abs(w / h - frame.width / frame.height) > 0.04
  )
    return null;
  const img = await createImageBitmap(
    await camera.takePhoto({ imageWidth: w, imageHeight: h }),
  );
  try {
    if (img.width <= frame.width || img.height <= frame.height) return null;
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c;
  } finally {
    img.close();
  }
}
export function cameraView(z: number, angle: number, x: number, y: number) {
  const w = 1 / z,
    raw = { x: ((1 - w) * x) / 100, y: ((1 - w) * y) / 100, w, h: w };
  let view = raw;
  for (let i = 0; i < angle % 4; i++)
    view = { x: 1 - view.y - view.h, y: view.x, w: view.h, h: view.w };
  return view;
}
