import { inkColor, linePath } from "./board";
import { stackItems } from "./layers";
import type { Doc } from "./model";

// Compact cover for the native catalogue. It is generated only when a file changes.
export async function cover(doc: Doc) {
  const s = doc.slides[0],
    canvas = document.createElement("canvas");
  const scale = Math.min(192 / doc.width, 128 / doc.height);
  canvas.width = Math.max(1, Math.round(doc.width * scale));
  canvas.height = Math.max(1, Math.round(doc.height * scale));
  const c = canvas.getContext("2d");
  if (!c) return "";
  c.scale(scale, scale);
  c.fillStyle = s.bg;
  c.fillRect(0, 0, doc.width, doc.height);
  const picture = async (
    asset: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fit = "cover",
  ) => {
    const img = new Image();
    img.src = doc.media[asset];
    await img.decode();
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const ratio =
      fit === "contain"
        ? Math.min(w / img.width, h / img.height)
        : Math.max(w / img.width, h / img.height);
    const dw = fit === "fill" ? w : ratio * img.width,
      dh = fit === "fill" ? h : ratio * img.height;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    c.restore();
  };
  if (s.bgAsset) await picture(s.bgAsset, 0, 0, doc.width, doc.height);
  for (const it of stackItems(doc, s)) {
    if (it.hidden) continue;
    c.save();
    c.globalAlpha = it.opacity;
    c.translate(it.x + it.w / 2, it.y + it.h / 2);
    c.rotate((it.rotation * Math.PI) / 180);
    c.translate(-it.w / 2, -it.h / 2);
    if (it.kind === "image" && it.asset)
      await picture(it.asset, 0, 0, it.w, it.h, it.fit);
    else if (it.kind === "text") {
      const html = new DOMParser().parseFromString(
        (it.html || "").replace(/<br\s*\/?>/gi, "\n"),
        "text/html",
      );
      c.fillStyle = it.color;
      c.font =
        (it.weight || 400) +
        " " +
        (it.size || 32) +
        "px " +
        JSON.stringify(it.font || "DM Sans");
      c.textBaseline = "top";
      (html.body.textContent || "")
        .split("\n")
        .forEach((line, i) =>
          c.fillText(line, 0, i * (it.size || 32) * (it.leading || 1.1), it.w),
        );
    } else if (it.kind === "ink" && it.ink) {
      const marker = it.ink.tool === "marker";
      c.scale(it.w / it.ink.width, it.h / it.ink.height);
      c.strokeStyle = inkColor(it.color, marker);
      c.lineWidth = it.strokeWidth ?? 1;
      c.lineCap = "round";
      c.lineJoin = "round";
      if (marker) {
        c.globalCompositeOperation = "darken";
        c.globalAlpha *= 0.7;
      }
      c.stroke(new Path2D(linePath(it.ink.points)));
    } else if (it.kind === "app" || it.kind === "camera") {
      c.fillStyle = "#e5ede6";
      c.fillRect(0, 0, it.w, it.h);
      c.fillStyle = "#25382b";
      c.font = "28px sans-serif";
      c.fillText(
        it.kind === "camera"
          ? "Dokumentenkamera"
          : (it.app?.name ?? "Anwendung"),
        8,
        36,
        it.w - 16,
      );
    } else if (it.kind === "shape") {
      c.fillStyle = it.fill;
      c.fillRect(0, 0, it.w, it.h);
    }
    c.restore();
  }
  return canvas.toDataURL("image/webp", 0.7);
}
