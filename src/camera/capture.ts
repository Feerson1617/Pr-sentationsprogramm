// Device acquisition is isolated from the slide model and the printable renderer.
export async function acquireVideo(deviceId: string) {
  const adapter = window.folioDesktop?.camera;
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error(
      "Die Kamera benötigt eine lokale oder vertrauenswürdige HTTPS-Ansicht.",
    );
  const grant = await adapter?.acquire();
  let stream: MediaStream | undefined;
  try {
    return (stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
    }));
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
