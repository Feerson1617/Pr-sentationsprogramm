import { labelRef } from "./keyboard-format";
import React, { useState, useRef } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Underline,
  Move,
  Minus,
  Plus,
} from "lucide-react";
import { fonts } from "./fonts";
import { Floating } from "./Floating";
import type { Item } from "./model";
import {
  type MethodStyle,
  type ValueSquare,
  type ValueAction,
  type ValuePoint,
  type ValuePosition,
  valueText,
  valueGeometry,
} from "./value-square";
import {
  labelBoxes,
  tagBoxes,
  tagName,
  cssText,
  triangleLayout,
} from "./method-layout";

type Commit = (a: ValueAction) => void;
type Text = ReturnType<typeof cssText>;
type Box = ValuePoint & { w: number; h: number };
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
let canvas: CanvasRenderingContext2D | null;
function wrap(text: string, width: number, font: Text) {
  if (typeof document !== "undefined")
    canvas ??= document.createElement("canvas").getContext("2d");
  if (canvas)
    canvas.font =
      font.fontStyle +
      " " +
      font.fontWeight +
      " " +
      font.fontSize +
      'px "' +
      font.fontFamily +
      '"';
  const result: string[] = [];
  let line = "";
  for (const c of Array.from(text)) {
    const current = line + c;
    if (
      line &&
      (canvas?.measureText(current).width ??
        current.length * font.fontSize * 0.63) > width
    ) {
      const space = line.lastIndexOf(" ");
      result.push(space > 0 ? line.slice(0, space) : line);
      line = (space > 0 ? line.slice(space + 1) : "") + c;
    } else line = current;
  }
  if (line) result.push(line);
  return result;
}
function fitText(text: string, width: number, height: number, font: Text) {
  const w = Math.max(1, width);
  let size = font.fontSize,
    lines = wrap(text, w, font);
  if (lines.length * size * 1.14 > height) {
    let lo = 0,
      hi = size;
    for (let i = 0; i < 8; i++) {
      const n = (lo + hi) / 2,
        trial = wrap(text, w, { ...font, fontSize: n });
      if (n * trial.length * 1.14 <= height) {
        lo = n;
        lines = trial;
      } else hi = n;
    }
    size = Math.max(0.1, lo);
  }
  return { size, lines };
}
// The same box is used by the on-slide editor, thumbnails and print.
export function printText(text: string, b: Box, font: Text) {
  const { lines, size } = fitText(text, b.w - 6, b.h, font);
  const align = font.textAlign;
  return (
    <text
      x={b.x}
      y={b.y}
      fontFamily={font.fontFamily}
      fontWeight={font.fontWeight}
      fill={font.color}
      fontSize={size}
      fontStyle={font.fontStyle}
      textDecoration={font.textDecoration}
      textAnchor={
        align === "center" ? "middle" : align === "left" ? "start" : "end"
      }
      dominantBaseline="central"
    >
      {lines.map((s, i) => (
        <tspan
          key={i}
          x={
            b.x +
            (align === "center"
              ? 0
              : (align === "left" ? -1 : 1) * (b.w / 2 - 3))
          }
          y={b.y + (i - (lines.length - 1) / 2) * size * 1.14}
        >
          {s}
        </tspan>
      ))}
    </text>
  );
}
export function MethodPrint({
  it,
  plan,
  boxes,
}: {
  it: Item;
  plan: ValueSquare;
  boxes?: Map<number, Box>;
}) {
  const size = Math.max(16, Math.min(it.w, it.h) * 0.062);
  const tags = boxes ?? tagBoxes(it.w, it.h, plan, size);
  return (
    <g pointerEvents="none">
      {labelBoxes(it.w, it.h, plan).map((b) => (
        <g key={b.key}>
          {printText(
            b.value,
            b,
            cssText(plan.styles?.[b.key], it.font, b.font, b.color),
          )}
        </g>
      ))}
      {plan.positions.map((p) => {
        const tag = tagName(p),
          b = tags.get(p.id)!;
        if (!tag) return null;
        return (
          <g key={p.id}>
            <rect
              x={b.x - b.w / 2}
              y={b.y - b.h / 2}
              rx={b.h * 0.44}
              width={b.w}
              height={b.h}
              fill="white"
              stroke={p.color}
              strokeWidth={2}
            />
            {printText(
              tag,
              b,
              cssText(
                plan.styles?.["tag" + p.id],
                it.font,
                size * 0.42,
                "#24332b",
              ),
            )}
          </g>
        );
      })}
    </g>
  );
}
export function MethodFormat({
  font,
  patch,
  move,
}: {
  font: Text;
  patch: (s: MethodStyle) => void;
  move?: React.PointerEventHandler<HTMLButtonElement>;
}) {
  const button = (
    name: string,
    icon: React.ReactNode,
    fn: () => void,
    on?: boolean,
  ) => (
    <button
      type="button"
      aria-pressed={on}
      title={name}
      aria-label={name}
      onPointerDown={(e) => e.preventDefault()}
      onClick={fn}
    >
      {icon}
    </button>
  );
  return (
    <div className="method-format">
      <select
        aria-label="Schriftart"
        value={font.fontFamily}
        onChange={(e) => patch({ font: e.target.value })}
      >
        {fonts.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
      {button("Schrift verkleinern", <Minus />, () =>
        patch({ size: Math.max(6, Math.round(font.fontSize) - 2) }),
      )}
      <input
        type="number"
        aria-label="Schriftgröße"
        min="6"
        max="160"
        key={font.fontSize}
        defaultValue={Math.round(font.fontSize)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (n >= 6 && n <= 160) patch({ size: n });
          else e.target.value = String(Math.round(font.fontSize));
        }}
      />
      {button("Schrift vergrößern", <Plus />, () =>
        patch({ size: Math.min(160, Math.round(font.fontSize) + 2) }),
      )}
      <input
        type="color"
        aria-label="Schriftfarbe"
        value={font.color}
        onChange={(e) => patch({ color: e.target.value })}
      />
      {button(
        "Fett",
        <Bold />,
        () => patch({ bold: font.fontWeight !== 700 }),
        font.fontWeight === 700,
      )}
      {button(
        "Kursiv",
        <Italic />,
        () => patch({ italic: font.fontStyle !== "italic" }),
        font.fontStyle === "italic",
      )}
      {button(
        "Unterstrichen",
        <Underline />,
        () => patch({ underline: font.textDecoration !== "underline" }),
        font.textDecoration === "underline",
      )}
      {button(
        "Linksbündig",
        <AlignLeft />,
        () => patch({ align: "left" }),
        font.textAlign === "left",
      )}
      {button(
        "Zentriert",
        <AlignCenter />,
        () => patch({ align: "center" }),
        font.textAlign === "center",
      )}
      {button(
        "Rechtsbündig",
        <AlignRight />,
        () => patch({ align: "right" }),
        font.textAlign === "right",
      )}
      {move && (
        <button
          type="button"
          aria-label="Beschriftung verschieben"
          title="Beschriftung verschieben"
          onPointerDown={move}
          style={{ touchAction: "none", cursor: "move" }}
        >
          <Move />
        </button>
      )}
    </div>
  );
}
function dragOffset(
  e: React.PointerEvent<HTMLElement>,
  it: Item,
  el: HTMLElement,
  start: MethodStyle,
  done: (st: MethodStyle) => void,
) {
  const handle = e.currentTarget,
    root = el.closest<HTMLElement>(".value-widget")!;
  const svg = root.querySelector<SVGSVGElement>(":scope > svg");
  const inverse = svg?.getScreenCTM()?.inverse();
  const factor = root.getBoundingClientRect().width / it.w;
  const base = el.style.translate;
  const delta = (m: PointerEvent) => {
    const a = new DOMPoint(m.clientX - e.clientX, m.clientY - e.clientY, 0, 0);
    return inverse
      ? a.matrixTransform(inverse)
      : { x: a.x / factor, y: a.y / factor };
  };
  let moved = false;
  function preview(m: PointerEvent) {
    const d = delta(m);
    if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 4)
      moved = true;
    if (moved) el.style.translate = d.x + "px " + d.y + "px";
  }
  function finish(m: PointerEvent) {
    handle.removeEventListener("pointermove", preview);
    handle.removeEventListener("pointerup", finish);
    handle.removeEventListener("pointercancel", finish);
    el.style.translate = base;
    if (!moved || m.type !== "pointerup") return;
    const d = delta(m);
    let dx = clamp((start.dx ?? 0) + d.x / it.w),
      dy = clamp((start.dy ?? 0) + d.y / it.h);
    if (!svg) {
      // A legend name must stay reachable within its own row, without
      // stealing hits from either the group dot or the options button.
      const roomX = Math.min(
        it.w * 0.09,
        (el.previousElementSibling?.clientWidth ?? 0) * 0.48,
      );
      const roomY = Math.max(
        0,
        ((el.parentElement?.clientHeight ?? 0) -
          parseFloat(getComputedStyle(el).fontSize) * 1.2) /
          2,
      );
      dx = Math.max(-roomX, Math.min(roomX, dx * it.w)) / it.w;
      dy = Math.max(-roomY, Math.min(roomY, dy * it.h)) / it.h;
    }
    done({ dx, dy });
    handle.addEventListener("click", (ev) => ev.stopPropagation(), {
      capture: true,
      once: true,
    });
  }
  handle.setPointerCapture(e.pointerId);
  handle.addEventListener("pointermove", preview);
  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", finish);
}
export function MethodField({
  it,
  plan,
  id,
  label,
  value,
  commit,
  font,
  box,
  group,
}: {
  it: Item;
  plan: ValueSquare;
  id: string;
  label: string;
  value: string;
  commit: Commit;
  font: Text;
  box?: Box;
  group?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null),
    [editing, edit] = useState(false);
  const st = plan.styles?.[id] ?? {};
  const patch = (patch: MethodStyle) =>
    commit({ type: "style", key: id, patch });
  const fit = box
    ? fitText(value || label, box.w - 10, box.h - 7, font).size
    : font.fontSize;
  const reduced = fit + 1 < font.fontSize && !!value;
  const style: React.CSSProperties = box
    ? {
        ...font,
        left: box.x - box.w / 2,
        top: box.y - box.h / 2,
        width: box.w,
        height: box.h,
        fontSize: editing ? font.fontSize : fit,
      }
    : {
        ...font,
        position: "relative",
        left: (st.dx ?? 0) * it.w,
        top: (st.dy ?? 0) * it.h,
        width: "100%",
      };
  return (
    <>
      <textarea
        ref={el=>{
          ref.current=el;
          return labelRef({size:font.fontSize,color:font.color,bold:font.fontWeight>=600,italic:font.fontStyle==="italic",underline:font.textDecoration==="underline"},patch)(el);
        }}
        className="value-inline-name"
        aria-label={label}
        title={
          reduced
            ? value + " · Für die verfügbare Fläche eingepasst"
            : value || label
        }
        data-method-label={id}
        data-fitted={reduced || undefined}
        key={value}
        defaultValue={value}
        rows={1}
        maxLength={80}
        placeholder={box ? label : undefined}
        style={style}
        onPointerDown={stop}
        onDoubleClick={stop}
        onClick={(e) => {
          stop(e);
          edit(true);
        }}
        onFocus={(e) => {
          e.currentTarget.select();
          edit(true);
        }}
        onBlur={(e) => {
          const next = valueText(e.currentTarget.value);
          e.currentTarget.value = next || (group ? "Gruppe " + group : "");
          e.currentTarget.scrollTop = 0;
          if (next !== value)
            commit(
              group
                ? { type: "name", id: group, text: next }
                : {
                    type: "axis",
                    axis: id as import("./value-square").MethodKey,
                    text: next,
                  },
            );
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || e.key === "Enter") {
            e.preventDefault();
            if (e.key === "Escape") e.currentTarget.value = value;
            edit(false);
            e.currentTarget.blur();
          }
        }}
      />
      {editing && ref.current && (
        <Floating
          anchor={ref.current}
          close={() => edit(false)}
          label={label + " formatieren"}
          className="popup method-format-popup"
        >
          <MethodFormat
            font={font}
            patch={patch}
            move={(e) => {
              e.preventDefault();
              if (ref.current) dragOffset(e, it, ref.current, st, patch);
            }}
          />
        </Floating>
      )}
    </>
  );
}
export function MethodFields({
  it,
  plan,
  commit,
}: {
  it: Item;
  plan: ValueSquare;
  commit: Commit;
}) {
  return (
    <>
      {labelBoxes(it.w, it.h, plan).map((b) => (
        <MethodField
          key={b.key}
          it={it}
          plan={plan}
          box={b}
          id={b.key}
          label={b.title}
          value={b.value}
          commit={commit}
          font={cssText(plan.styles?.[b.key], it.font, b.font, b.color)}
        />
      ))}
    </>
  );
}
export function MethodTag({
  it,
  p,
  b,
  size,
  active,
  commit,
  open,
}: {
  it: Item;
  p: ValuePosition;
  b: Box;
  size: number;
  active: boolean;
  commit: Commit;
  open: (el: HTMLElement) => void;
}) {
  const key = "tag" + p.id,
    st = it.valueSquare?.styles?.[key],
    name = tagName(p);
  const font = cssText(st, it.font, size * 0.3, "#24332b"),
    wide = p.mode === "name" || p.mode === "both" || !!st?.size;
  const c = it.valueSquare?.triangle
    ? triangleLayout(it.w, it.h).point(p)
    : valueGeometry(it.w, it.h, p);
  const fit = fitText(name, b.w - size * 0.33 - 8, b.h * 0.78, font).size;
  return (
    <button
      type="button"
      data-value-plus={p.id}
      data-fitted={fit + 1 < font.fontSize || undefined}
      className={"value-plus" + (wide ? " wide" : "")}
      title={p.name + " · Bearbeiten oder Beschriftung verschieben"}
      aria-label={p.name + " einstellen"}
      style={{
        left: b.x,
        top: b.y,
        color: p.color,
        width: b.w,
        height: b.h,
        zIndex: active ? 4 : 2,
        touchAction: "none",
      }}
      onPointerDown={(e) => {
        stop(e);
        if (e.button === 0)
          dragOffset(
            e,
            it,
            e.currentTarget,
            { dx: (b.x - c.x) / it.w, dy: (b.y - c.y) / it.h },
            (patch) => commit({ type: "style", key, patch }),
          );
      }}
      onDoubleClick={stop}
      onClick={(e) => {
        stop(e);
        open(e.currentTarget);
      }}
    >
      <span style={{ ...font, borderColor: p.color, fontSize: fit }}>
        {name && (
          <b style={{ flex: wide ? 1 : undefined, fontWeight: "inherit" }}>
            {name}
          </b>
        )}
        <Plus style={{ width: size * 0.24, height: size * 0.24 }} />
      </span>
    </button>
  );
}
