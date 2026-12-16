import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Type,
  Plus,
  Minus,
  ArrowDown,
  ArrowUp,
  ArrowDownToLine,
  ArrowUpToLine,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Layers,
  MoreHorizontal,
  Palette,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { layerCommands } from "./layers";
import { valueColors } from "./value-square";
import { timerColors } from "./timer-caption";
import { isLine } from "./connectors";
import type { Item } from "./model";

export type Shortcut = {
  icon: LucideIcon;
  label: string;
  title?: string;
  run: () => void;
};
type Props = {
  x: number;
  y: number;
  live: boolean;
  selection: Item[];
  action: (id: string) => void;
  resizeText: (size: number) => void;
  patch: (changes: Partial<Item>) => void;
  more: () => void;
  close: () => void;
  special?: Shortcut;
  secondary?: Shortcut;
  result?: Shortcut;
};
type Level = "main" | "color" | "layer" | "size";
type Entry = Shortcut & {
  slot: number;
  swatch?: string;
  current?: boolean;
  danger?: boolean;
};

const shortLabels: Record<string, string> = {
  Duplizieren: "Kopie",
  Verbinden: "Binden",
  Beschriften: "Text",
  Auswerten: "Werte",
  Maximieren: "Vollbild",
  Vergleichen: "Vergleich",
  "Ganz zurück": "Hinten",
  "Ganz vor": "Vorne",
  "Ohne Muster": "Muster aus",
  Ausschnitt: "Zuschnitt",
  Terrakotta: "Tonrot",
};
export function ActionRing({
  x,
  y,
  live,
  selection,
  action,
  patch,
  resizeText,
  more,
  close,
  special,
  secondary,
  result,
}: Props) {
  const [level, setLevel] = useState<Level>("main");
  const shell = useRef<HTMLDivElement>(null);
  const single = selection.length === 1 ? selection[0] : undefined;
  const property =
    single?.kind === "shape"
      ? isLine(single)
        ? "stroke"
        : "fill"
      : single && ["ink", "timer", "text"].includes(single.kind)
        ? "color"
        : undefined;
  const current = single && property ? single[property] : undefined;
  const uncover = !live && selection.every((it) => it.cover);
  const back = () => (level === "main" ? close() : setLevel("main"));
  const entries: Entry[] = [],
    outer: Entry[] = [];
  const size = single?.size ?? 30;
  const toggle = (v: Level) => setLevel(level === v ? "main" : v);
  {
    entries.push(
      {
        slot: 0,
        icon: uncover ? Eye : EyeOff,
        label: uncover ? "Aufdecken" : "Verdecken",
        title: live
          ? "Verdecken"
          : uncover
            ? "Abdeckung entfernen"
            : "Zu Beginn verdecken",
        run: () => patch({ cover: !uncover }),
      },
      {
        slot: 3,
        icon: Trash2,
        label: "Löschen",
        danger: true,
        run: () => action("delete"),
      },
      {
        slot: 4,
        icon: Copy,
        label: "Duplizieren",
        run: () => action("duplicate"),
      },
      { slot: 5, icon: Layers, label: "Ebene", run: () => toggle("layer") },
    );
    const moreAction = { icon: MoreHorizontal, label: "Mehr", run: more };
    entries.push({
      slot: 1,
      ...(property
        ? { icon: Palette, label: "Farbe", run: () => toggle("color") }
        : (secondary ?? moreAction)),
    });
    if (special || property || secondary)
      entries.push({ slot: 2, ...(special ?? moreAction) });
    if (result && single?.kind !== "shape" && single?.kind !== "text") {
      entries.push({ slot: 6, ...result });
      if (!special && !property && !secondary)
        entries[entries.length - 1].slot = 2;
    }
    if (single && (single.kind === "text" || single.kind === "shape")) {
      entries.push({
        slot: 6,
        icon: Type,
        label: "Größe",
        title: "Schriftgröße",
        run: () => toggle("size"),
      });
    }
  }
  if (level === "size") {
    [16, 20, 24, 28, 32, 36, 40, 48, 60, 72].forEach((value, i) =>
      outer.push({
        slot: i + 1,
        icon: Type,
        label: String(value),
        title: "Schriftgröße " + value,
        current: size === value,
        run: () => {
          if (size !== value) resizeText(value);
        },
      }),
    );
    for (const delta of [-2, 2]) {
      const next = Math.max(1, Math.min(4096, Math.round(size) + delta));
      outer.push({
        slot: delta < 0 ? 11 : 0,
        icon: delta < 0 ? Minus : Plus,
        label: delta < 0 ? "Kleiner" : "Größer",
        title: delta < 0 ? "Schrift verkleinern" : "Schrift vergrößern",
        run: () => {
          if (next !== size) resizeText(next);
        },
      });
    }
  } else if (level === "layer") {
    const icons = {
      front: ArrowUpToLine,
      forward: ArrowUp,
      backward: ArrowDown,
      back: ArrowDownToLine,
    };
    (["front", "forward", "back", "backward"] as const).forEach((id, slot) =>
      outer.push({
        slot,
        icon: icons[id],
        label: ["Ganz vor", "Vor", "Ganz zurück", "Zurück"][slot],
        title: layerCommands[id],
        run: () => action(id),
      }),
    );
  } else if (property && level === "color") {
    const palette: Record<string, string> = {
      ...(single?.kind === "timer" ? timerColors : valueColors),
      "#ffffff": "Weiß",
    };
    if (current && /^#[a-f0-9]{6}$/i.test(current) && !palette[current])
      palette[current] = "Aktuell";
    Object.entries(palette).forEach(([swatch, label], slot) =>
      outer.push({
        slot,
        icon: Check,
        label,
        swatch,
        current: current === swatch,
        title: "Farbe " + label,
        run: () =>
          current === swatch ? close() : patch({ [property]: swatch }),
      }),
    );
  }
  useLayoutEffect(() => {
    const box = shell.current!;
    function place() {
      const v = window.visualViewport,
        w = v?.width ?? innerWidth,
        h = v?.height ?? innerHeight;
      const side = level === "main" ? 218 : 344;
      const compact =
        Math.min(w, h) < side + 16 ||
        parseFloat(getComputedStyle(box).fontSize) > 17;
      box.classList.toggle("compact", compact);
      box.style.width = Math.min(w - 16, side) + "px";
      box.style.maxHeight = h - 16 + "px";
      const dim = box.getBoundingClientRect();
      // Keep the hub stationary when a second ring can fit at this edge.
      const offset = !compact && Math.min(w, h) >= 360 ? (344 - side) / 2 : 0;
      box.style.left =
        (v?.offsetLeft ?? 0) +
        Math.max(
          8 + offset,
          Math.min(x - dim.width / 2, w - dim.width - 8 - offset),
        ) +
        "px";
      box.style.top =
        (v?.offsetTop ?? 0) +
        Math.max(
          8 + offset,
          Math.min(y - dim.height / 2, h - dim.height - 8 - offset),
        ) +
        "px";
    }
    place();
    box
      .querySelector<HTMLButtonElement>(".ring-center")
      ?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(box);
    const v = window.visualViewport;
    window.addEventListener("resize", place);
    v?.addEventListener("resize", place);
    v?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      v?.removeEventListener("resize", place);
      v?.removeEventListener("scroll", place);
    };
  }, [level, x, y]);
  const positions =
    entries.length > 6 ? [0, 1, 2, 4, 5, 6, 7] : [0, 1, 3, 4, 5, 7];
  return createPortal(
    <div
      className="ring-shield"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) close();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div
        ref={shell}
        className={"action-ring floating ring-" + level}
        role="menu"
        aria-label="Elementaktionen"
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
            return;
          }
          if (
            ![
              "ArrowUp",
              "ArrowLeft",
              "ArrowRight",
              "ArrowDown",
              "Tab",
            ].includes(e.key)
          )
            return;
          e.preventDefault();
          e.stopPropagation();
          const all = [...e.currentTarget.querySelectorAll("button")];
          const delta =
            e.key === "ArrowLeft" || e.key === "ArrowUp" || e.shiftKey ? -1 : 1;
          all[
            (all.indexOf(document.activeElement as HTMLButtonElement) +
              delta +
              all.length) %
              all.length
          ]?.focus();
        }}
      >
        <button type="button" className="ring-center" onClick={back}>
          {level === "main" ? <X /> : <ArrowLeft />}
          {level === "main" ? "Schließen" : "Zurück"}
        </button>
        {[entries, outer].map((items, ring) =>
          items.map(
            ({
              slot,
              icon: Icon,
              label,
              title,
              swatch,
              current,
              danger,
              run,
            }) => {
              const radius = ring ? 141 : 78;
              const angle =
                2 *
                Math.PI *
                (ring
                  ? Math.round((slot * 12) / items.length) / 12
                  : positions[slot] / 8);
              return (
                <button
                  type="button"
                  key={(ring ? level : "inner") + slot}
                  data-ring={ring ? "outer" : "inner"}
                  className={danger ? "destructive" : ""}
                  title={title ?? label}
                  aria-label={title ?? label}
                  aria-pressed={current}
                  style={{
                    left: "calc(50% + " + radius * Math.sin(angle) + "px)",
                    top: "calc(50% - " + radius * Math.cos(angle) + "px)",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!danger || e.detail <= 1) run();
                  }}
                >
                  {swatch ? (
                    <span
                      className="ring-swatch"
                      style={{ background: swatch }}
                    >
                      {current && <Check />}
                    </span>
                  ) : (
                    <Icon aria-hidden />
                  )}
                  <span className="ring-caption">
                    {label === "Größe" && level === "size"
                      ? Math.round(size)
                      : (shortLabels[label] ?? label)}
                  </span>
                </button>
              );
            },
          ),
        )}
      </div>
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
