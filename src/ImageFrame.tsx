import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Check, Scan } from "lucide-react";
import type { Item } from "./model";

export function ImageFrame({
  it,
  src,
  editable,
  commit,
}: {
  it: Item;
  src: string;
  editable: boolean;
  commit?: (values: Partial<Item>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    img = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(false),
    [preview, setPreview] = useState<{ cropX: number; cropY: number } | null>(
      null,
    );
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    cx: number;
    cy: number;
    scale: number;
    dw: number;
    dh: number;
  } | null>(null);
  const enabled = editable && !it.locked && !it.pdfAsset,
    cropping = active && enabled,
    zoom = it.cropZoom ?? 1;
  const view = it.cropRect;
  const cx = preview?.cropX ?? it.cropX ?? 50,
    cy = preview?.cropY ?? it.cropY ?? 50;
  useEffect(() => {
    const obj = ref.current?.closest("[data-item]");
    if (!obj || !enabled) return;
    const enter = (e: Event) => {
      if ((e.target as Element).closest("button")) return;
      e.stopPropagation();
      setActive((v) => !v);
    };
    obj.addEventListener("dblclick", enter);
    return () => obj.removeEventListener("dblclick", enter);
  }, [enabled]);
  useEffect(() => {
    if (!enabled) setActive(false);
  }, [enabled]);
  useEffect(() => {
    if (!cropping) return;
    const close = () => {
      setActive(false);
      setPreview(null);
      drag.current = null;
    };
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [cropping]);
  function offset(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return null;
    const a = (it.rotation * Math.PI) / 180,
      dx = (e.clientX - d.x) / d.scale,
      dy = (e.clientY - d.y) / d.scale;
    const clamp = (n: number) => Math.max(0, Math.min(100, n));
    return {
      cropX:
        d.dw > 0.001
          ? clamp(d.cx - (100 * (dx * Math.cos(a) + dy * Math.sin(a))) / d.dw)
          : d.cx,
      cropY:
        d.dh > 0.001
          ? clamp(d.cy - (100 * (-dx * Math.sin(a) + dy * Math.cos(a))) / d.dh)
          : d.cy,
    };
  }
  function zoomView(k: number) {
    const v = view!,
      ratio = Math.max(
        0.001 / Math.min(v.w, v.h),
        Math.min(k, Math.max(1 / v.w, 1 / v.h)),
      ),
      w = v.w * ratio,
      h = v.h * ratio;
    return {
      w,
      h,
      x: Math.max(0, Math.min(1 - w, v.x + (v.w - w) / 2)),
      y: Math.max(0, Math.min(1 - h, v.y + (v.h - h) / 2)),
    };
  }
  return (
    <div
      ref={ref}
      className={"image-frame" + (cropping ? " cropping" : "")}
      onPointerDown={(e) => {
        if (!cropping) return;
        e.stopPropagation();
        if ((e.target as Element).closest("button") || e.button !== 0) return;
        e.preventDefault();
        const i = img.current!,
          ratio =
            Math.max(it.w / i.naturalWidth, it.h / i.naturalHeight) * zoom;
        const surface = ref.current!.closest<HTMLElement>(".slide-surface")!;
        const scale =
          surface.getBoundingClientRect().width / surface.offsetWidth || 1;
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          cx: view && view.w !== 1 ? (view.x / (1 - view.w)) * 100 : cx,
          cy: view && view.h !== 1 ? (view.y / (1 - view.h)) * 100 : cy,
          scale,
          dw: view ? it.w / view.w - it.w : i.naturalWidth * ratio - it.w,
          dh: view ? it.h / view.h - it.h : i.naturalHeight * ratio - it.h,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const v = offset(e);
        if (v && drag.current)
          setPreview(
            Math.abs(v.cropX - drag.current.cx) +
              Math.abs(v.cropY - drag.current.cy) >
              0.001
              ? v
              : null,
          );
      }}
      onPointerUp={(e) => {
        const d = drag.current,
          v = offset(e);
        drag.current = null;
        setPreview(null);
        if (
          v &&
          d &&
          Math.abs(v.cropX - d.cx) + Math.abs(v.cropY - d.cy) > 0.001
        )
          commit?.(
            view
              ? {
                  cropRect: {
                    ...view,
                    x: ((1 - view.w) * v.cropX) / 100,
                    y: ((1 - view.h) * v.cropY) / 100,
                  },
                }
              : { fit: "cover", ...v },
          );
      }}
      onPointerCancel={() => {
        drag.current = null;
        setPreview(null);
      }}
    >
      <img
        ref={img}
        src={src}
        alt=""
        draggable={false}
        style={{
          objectFit: view ? "fill" : preview ? "cover" : it.fit,
          objectPosition: cx + "% " + cy + "%",
          width: zoom * 100 + "%",
          height: zoom * 100 + "%",
          left: (1 - zoom) * cx + "%",
          top: (1 - zoom) * cy + "%",
          ...(view
            ? {
                width: 100 / view.w + "%",
                height: 100 / view.h + "%",
                left:
                  (-100 * (preview ? ((1 - view.w) * cx) / 100 : view.x)) /
                    view.w +
                  "%",
                top:
                  (-100 * (preview ? ((1 - view.h) * cy) / 100 : view.y)) /
                    view.h +
                  "%",
              }
            : {}),
        }}
      />
      {cropping && (
        <div
          className="crop-controls"
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <button
            title="Bildausschnitt verkleinern"
            disabled={view ? view.w >= 1 && view.h >= 1 : zoom <= 1}
            onClick={() =>
              commit?.(
                view
                  ? { cropRect: zoomView(1.25) }
                  : { fit: "cover", cropZoom: Math.max(1, zoom / 1.25) },
              )
            }
          >
            <Minus />
          </button>
          <button
            title="Bildausschnitt vergrößern"
            disabled={view ? Math.min(view.w, view.h) <= 0.001 : zoom >= 8}
            onClick={() =>
              commit?.(
                view
                  ? { cropRect: zoomView(0.8) }
                  : { fit: "cover", cropZoom: Math.min(8, zoom * 1.25) },
              )
            }
          >
            <Plus />
          </button>
          <button
            title="Ganzes Bild einpassen"
            onClick={() => {
              commit?.({
                fit: "contain",
                cropRect: undefined,
                cropZoom: undefined,
                cropX: 50,
                cropY: 50,
              });
              setActive(false);
            }}
          >
            <Scan />
          </button>
          <button title="Zuschnitt beenden" onClick={() => setActive(false)}>
            <Check />
          </button>
        </div>
      )}
    </div>
  );
}
