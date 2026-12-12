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
// Keep three recent source frames in memory. Scores are used only on interruption.
export function frameHistory(v: HTMLVideoElement, track: MediaStreamTrack) {
  const frames: { c: HTMLCanvasElement; score: number }[] = [],
    probe = document.createElement("canvas");
  probe.width = 112;
  probe.height = 80;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  let time = -1;
  function sample() {
    if (
      track.muted ||
      track.readyState === "ended" ||
      v.currentTime === time ||
      !v.videoWidth ||
      !ctx
    )
      return;
    const spare = frames.length >= 3 ? frames.shift() : null,
      c = currentFrame(v, spare?.c);
    if (!c) return;
    time = v.currentTime;
    ctx.drawImage(c, 0, 0, 112, 80);
    const d = ctx.getImageData(0, 0, 112, 80).data;
    let energy = 0;
    for (let y = 1; y < 79; y++)
      for (let x = 1; x < 111; x++) {
        const i = 4 * (112 * y + x),
          g = (j: number) => d[j] * 0.21 + d[j + 1] * 0.72 + d[j + 2] * 0.07;
        energy += Math.abs(
          4 * g(i) - g(i - 4) - g(i + 4) - g(i - 448) - g(i + 448),
        );
      }
    frames.push({ c, score: energy });
  }
  sample();
  const timer = setInterval(sample, 280);
  return {
    best: () =>
      frames.reduce<(typeof frames)[number] | null>(
        (a, b) => (!a || b.score >= a.score * 0.97 ? b : a),
        null,
      )?.c,
    stop: () => clearInterval(timer),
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
