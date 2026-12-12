import type { Item } from "./model";
import type { Grip } from "./transform";
import { grips } from "./transform";
export type CropRect = { x: number; y: number; w: number; h: number };
export function imageView(it: Item, iw: number, ih: number): CropRect {
  if (it.cropRect) return { ...it.cropRect };
  const k = (it.fit === "cover" ? Math.max : Math.min)(it.w / iw, it.h / ih),
    z = it.cropZoom ?? 1;
  const w = it.w / (((it.fit ?? "fill") === "fill" ? it.w : iw * k) * z),
    h = it.h / (((it.fit ?? "fill") === "fill" ? it.h : ih * k) * z);
  return {
    x: ((1 - w) * (it.cropX ?? 50)) / 100,
    y: ((1 - h) * (it.cropY ?? 50)) / 100,
    w,
    h,
  };
}
export function sideCrop(
  it: Item,
  grip: Grip,
  dx: number,
  dy: number,
  iw: number,
  ih: number,
) {
  const [hx, hy] = grips[grip],
    v = imageView(it, iw, ih),
    a = (it.rotation * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const dw = hx
    ? Math.min(
        (Math.max(0, hx > 0 ? 1 - v.x - v.w : v.x) * it.w) / v.w,
        Math.max(1 - it.w, hx * (dx * c + dy * s)),
      )
    : 0;
  const dh = hy
    ? Math.min(
        (Math.max(0, hy > 0 ? 1 - v.y - v.h : v.y) * it.h) / v.h,
        Math.max(1 - it.h, hy * (-dx * s + dy * c)),
      )
    : 0;
  const w = it.w + dw,
    h = it.h + dh;
  return {
    x: it.x + (hx * dw * c - hy * dh * s - dw) / 2,
    y: it.y + (hx * dw * s + hy * dh * c - dh) / 2,
    w,
    h,
    cropRect: {
      x: v.x - (hx < 0 ? (dw * v.w) / it.w : 0),
      y: v.y - (hy < 0 ? (dh * v.h) / it.h : 0),
      w: (v.w * w) / it.w,
      h: (v.h * h) / it.h,
    },
  };
}
