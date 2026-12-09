import { Application } from "./Application";
import { useTouchMenu } from "./useTouchMenu";
import { stackItems } from "./layers";
import React, { useLayoutEffect, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { type Doc, type Slide, type Item, type Clock } from "./model";
import { cleanHTML } from "./storage";

import { Countdown, type TimerOp } from "./Countdown";
export type { TimerOp } from "./Countdown";
type Edit = {
  selected: string[];
  select: (id: string, multi: boolean) => void;
  clear: () => void;
  move: (dx: number, dy: number, id: string) => void;
  resize: (id: string, w: number, h: number) => void;
  text: (id: string, html: string) => void;
  editing: string | null;
  setEditing: (id: string | null) => void;
  snap: boolean;
  menu: (id: string, x: number, y: number) => void;
};
export function useFit(width: number, height: number) {
  const ref = useRef<HTMLDivElement>(null),
    [scale, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      set(Math.min(el.clientWidth / width, el.clientHeight / height));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);
  return { ref, scale };
}
function ShapeArt({ it }: { it: Item }) {
  const w = it.w,
    h = it.h,
    p = (it.strokeWidth ?? 0) / 2;
  const props = {
    fill: it.fill,
    stroke: it.stroke ?? it.color,
    strokeWidth: it.strokeWidth,
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" aria-hidden>
      {it.shape === "ellipse" ? (
        <ellipse
          {...props}
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(1, w / 2 - p)}
          ry={Math.max(1, h / 2 - p)}
        />
      ) : it.shape === "triangle" ? (
        <polygon
          {...props}
          points={`${w / 2},${p} ${w - p},${h - p} ${p},${h - p}`}
        />
      ) : it.shape === "line" || it.shape === "arrow" ? (
        <g
          stroke={it.stroke || it.fill}
          strokeWidth={it.strokeWidth || 4}
          fill="none"
        >
          <path d={`M 1 ${h / 2} H ${w - 4}`} />
          {it.shape === "arrow" && (
            <path d={`M ${w - 18} ${h / 2 - 9} l 14 9 -14 9`} />
          )}
        </g>
      ) : (
        <rect
          {...props}
          x={p}
          y={p}
          width={Math.max(1, w - 2 * p)}
          height={Math.max(1, h - 2 * p)}
          rx={it.shape === "round" ? Math.min(w, h) * 0.12 : 0}
        />
      )}
    </svg>
  );
}
function TextBody({
  it,
  editing,
  onInput,
  onFinish,
}: {
  it: Item;
  editing: boolean;
  onInput?: (html: string) => void;
  onFinish?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!editing && el.innerHTML !== it.html) el.innerHTML = it.html ?? "";
  }, [it.id, it.html, editing]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (editing && el.innerHTML !== it.html) el.innerHTML = it.html ?? "";
    if (editing) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    }
  }, [it.id, editing]);
  return (
    <div
      ref={ref}
      className="text-body"
      contentEditable={editing}
      suppressContentEditableWarning
      role={editing ? "textbox" : undefined}
      aria-label={editing ? "Text auf der Folie" : undefined}
      onPaste={(e) => {
        if (editing) {
          e.preventDefault();
          document.execCommand(
            "insertText",
            false,
            e.clipboardData.getData("text/plain"),
          );
        }
      }}
      onInput={(e) => {
        if (editing) onInput?.(cleanHTML(e.currentTarget.innerHTML));
      }}
      onBlur={onFinish}
      style={{
        fontFamily:
          JSON.stringify(it.font || "DM Sans") +
          ', "STIX Two Text", sans-serif',
        fontSize: it.size,
        fontWeight: it.weight,
        lineHeight: it.leading,
        color: it.color,
        background: it.fill,
        textAlign: it.align,
      }}
    />
  );
}
export function SlideSurface({
  doc,
  slide,
  edit,
  clocks = {},
  operate,
  applications,
}: {
  doc: Doc;
  slide: Slide;
  edit?: Edit;
  clocks?: Record<string, Clock>;
  applications?: {
    generation: Record<string, number>;
    max: string;
    tools: boolean;
  };
  operate?: (id: string, op: TimerOp, delta?: number) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    id: string;
    resize: boolean;
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const items = stackItems(doc, slide);
  const z = new Map(items.map((it, index) => [it.id, index + 1]));
  const containsApp = items.some((it) => it.kind === "app");
  const paint = containsApp
    ? [...items].sort((a, b) => a.id.localeCompare(b.id))
    : items;
  const touchMenu = useTouchMenu((target, x, y) => {
    const id = target.closest<HTMLElement>("[data-item]")?.dataset.item;
    if (edit && id) {
      setDrag(null);
      edit.menu(id, x, y);
    }
  });
  function down(e: React.PointerEvent, it: Item, resize = false) {
    if (!edit || edit.editing === it.id || e.button !== 0) return;
    e.stopPropagation();
    if (e.shiftKey || !edit.selected.includes(it.id))
      edit.select(it.id, e.shiftKey);
    if (it.locked || e.shiftKey || it.id === applications?.max) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: it.id, resize, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  }
  function motion(e: React.PointerEvent) {
    if (!drag || !board.current) return;
    const s = board.current.getBoundingClientRect().width / doc.width;
    let dx = (e.clientX - drag.x) / s,
      dy = (e.clientY - drag.y) / s;
    const it = items.find((i) => i.id === drag.id)!;
    if (drag.resize && it.kind === "app" && it.proportional) {
      const ratio = Math.max(
        24 / it.w,
        16 / it.h,
        1 + (Math.abs(dx / it.w) > Math.abs(dy / it.h) ? dx / it.w : dy / it.h),
      );
      dx = it.w * (ratio - 1);
      dy = it.h * (ratio - 1);
    }
    const guide: { x?: number; y?: number } = {};
    if (
      edit?.snap &&
      !drag.resize &&
      !e.altKey &&
      Math.abs(dx) + Math.abs(dy) > 4
    ) {
      const others = items.filter(
        (i) => i.id !== it.id && !edit.selected.includes(i.id) && !i.hidden,
      );
      const nearby = (at: number, size: number, targets: number[]) => {
        for (const t of targets)
          for (const edge of [at, at + size / 2, at + size])
            if (Math.abs(t - edge) < 6) return { line: t, delta: t - edge };
      };
      const x = nearby(it.x + dx, it.w, [
        doc.width / 2,
        0,
        doc.width,
        ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w]),
      ]);
      const y = nearby(it.y + dy, it.h, [
        doc.height / 2,
        0,
        doc.height,
        ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h]),
      ]);
      if (x) {
        dx += x.delta;
        guide.x = x.line;
      }
      if (y) {
        dy += y.delta;
        guide.y = y.line;
      }
    }
    setGuides(guide);
    setDrag({ ...drag, dx, dy });
  }
  function finish() {
    if (drag && edit && (drag.dx || drag.dy)) {
      const it = items.find((i) => i.id === drag.id)!;
      if (drag.resize)
        edit.resize(
          it.id,
          Math.max(it.kind === "timer" ? 104 : 24, it.w + drag.dx),
          Math.max(it.kind === "timer" ? 104 : 16, it.h + drag.dy),
        );
      else edit.move(drag.dx, drag.dy, it.id);
    }
    setDrag(null);
    setGuides({});
  }
  return (
    <div
      {...touchMenu}
      ref={board}
      className="slide-surface"
      style={{ width: doc.width, height: doc.height, background: slide.bg }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) edit?.clear();
      }}
      onPointerMove={motion}
      onPointerUp={finish}
      onPointerCancel={() => {
        setDrag(null);
        setGuides({});
      }}
    >
      {slide.bgAsset && (
        <img
          className="slide-backdrop"
          alt=""
          draggable={false}
          src={doc.media[slide.bgAsset]}
        />
      )}
      {paint
        .filter((it) => !it.hidden || (it.kind === "app" && applications))
        .map((it) => {
          const selected = !!edit?.selected.includes(it.id),
            moving =
              !!drag &&
              (it.id === drag.id || (selected && !drag.resize)) &&
              !it.locked;
          const changingSize = drag?.resize && it.id === drag.id;
          return (
            <div
              key={it.id}
              tabIndex={edit ? 0 : undefined}
              onFocus={(e) => {
                if (
                  edit &&
                  e.target === e.currentTarget &&
                  e.currentTarget.matches(":focus-visible") &&
                  !edit.selected.includes(it.id)
                )
                  edit.select(it.id, false);
              }}
              onContextMenu={(e) => {
                if (edit) {
                  e.preventDefault();
                  e.stopPropagation();
                  edit.menu(it.id, e.clientX, e.clientY);
                }
              }}
              data-item={it.id}
              data-kind={it.kind}
              className={
                "element" +
                (selected ? " selected" : "") +
                (edit && !it.locked ? " movable" : "")
              }
              style={{
                display: it.hidden ? "none" : undefined,
                zIndex: containsApp ? z.get(it.id) : undefined,
                left: it.x + (moving && !drag?.resize ? drag!.dx : 0),
                top: it.y + (moving && !drag?.resize ? drag!.dy : 0),
                width: Math.max(1, it.w + (changingSize ? drag!.dx : 0)),
                height: Math.max(1, it.h + (changingSize ? drag!.dy : 0)),
                transform: `rotate(${it.rotation}deg)`,
                ...(it.id === applications?.max
                  ? {
                      zIndex: items.length + 1,
                      left: 0,
                      top: 0,
                      width: doc.width,
                      height: doc.height,
                      transform: "none",
                    }
                  : {}),
                touchAction: edit ? "none" : undefined,
              }}
              onPointerDown={(e) => down(e, it)}
              onDoubleClick={() => {
                if (edit && it.kind === "text" && !it.locked)
                  edit.setEditing(it.id);
              }}
            >
              <div className="element-body" style={{ opacity: it.opacity }}>
                {it.kind === "text" ? (
                  <TextBody
                    it={it}
                    editing={edit?.editing === it.id}
                    onInput={(html) => edit?.text(it.id, html)}
                    onFinish={() => {
                      if (edit?.editing === it.id) edit.setEditing(null);
                    }}
                  />
                ) : it.kind === "image" ? (
                  <img
                    src={doc.media[it.asset!]}
                    draggable={false}
                    alt=""
                    style={{
                      objectFit: it.fit,
                      objectPosition: `${it.cropX ?? 50}% ${it.cropY ?? 50}%`,
                    }}
                  />
                ) : it.kind === "app" && it.app ? (
                  <Application
                    viewport={it.proportional ? it.appViewport : undefined}
                    refData={it.app}
                    interactive={!!applications}
                    generation={applications?.generation[it.id] ?? 0}
                  />
                ) : it.kind === "shape" ? (
                  <ShapeArt it={it} />
                ) : (
                  <Countdown
                    it={it}
                    clock={clocks[it.id]}
                    operate={
                      operate
                        ? (op, delta) => operate(it.id, op, delta)
                        : undefined
                    }
                  />
                )}
              </div>
              {it.kind === "app" && edit && applications?.tools && (
                <button
                  className="app-grip"
                  title={"Auswählen oder verschieben · " + it.app?.name}
                  onPointerDown={(e) => down(e, it)}
                >
                  ⠿
                </button>
              )}
              {selected &&
                it.id !== applications?.max &&
                (it.locked ? (
                  <LockKeyhole className="lock-mark" />
                ) : (
                  <button
                    className="resize"
                    title="Größe ändern"
                    aria-label="Größe ändern"
                    onPointerDown={(e) => down(e, it, true)}
                  />
                ))}
            </div>
          );
        })}
      {guides.x != null && (
        <i className="guide vertical" style={{ left: guides.x }} />
      )}
      {guides.y != null && (
        <i className="guide horizontal" style={{ top: guides.y }} />
      )}
    </div>
  );
}
export function FittedSlide(props: React.ComponentProps<typeof SlideSurface>) {
  const { ref, scale } = useFit(props.doc.width, props.doc.height);
  return (
    <div ref={ref} className="fitted">
      <div
        className="scale-layer"
        style={{
          width: props.doc.width,
          height: props.doc.height,
          transform: `scale(${scale})`,
        }}
      >
        <SlideSurface {...props} />
      </div>
    </div>
  );
}
