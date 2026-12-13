import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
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
  patch: (changes: Partial<Item>) => void;
  more: () => void;
  close: () => void;
  special?: Shortcut;
  secondary?: Shortcut;
};
type Level = "main" | "color" | "layer";
type Entry = Shortcut & {
  slot: number;
  swatch?: string;
  current?: boolean;
  danger?: boolean;
};

export function ActionRing({
  x,
  y,
  live,
  selection,
  action,
  patch,
  more,
  close,
  special,
  secondary,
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
  const entries: Entry[] = [];
  if (level === "main") {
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
      { slot: 5, icon: Layers, label: "Ebene", run: () => setLevel("layer") },
    );
    const moreAction = { icon: MoreHorizontal, label: "Mehr", run: more };
    entries.push({
      slot: 1,
      ...(property
        ? { icon: Palette, label: "Farbe", run: () => setLevel("color") }
        : (secondary ?? moreAction)),
    });
    if (special || property || secondary)
      entries.push({ slot: 2, ...(special ?? moreAction) });
  } else if (level === "layer") {
    const icons = {
      front: ArrowUpToLine,
      forward: ArrowUp,
      backward: ArrowDown,
      back: ArrowDownToLine,
    };
    (["front", "forward", "back", "backward"] as const).forEach((id, slot) =>
      entries.push({
        slot,
        icon: icons[id],
        label: ["Ganz vor", "Vor", "Ganz zurück", "Zurück"][slot],
        title: layerCommands[id],
        run: () => action(id),
      }),
    );
  } else if (property) {
    const palette: Record<string, string> = {
      ...(single?.kind === "timer" ? timerColors : valueColors),
      "#ffffff": "Weiß",
    };
    if (current && /^#[a-f0-9]{6}$/i.test(current) && !palette[current])
      palette[current] = "Aktuell";
    Object.entries(palette).forEach(([swatch, label], slot) =>
      entries.push({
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
      const side = level === "main" ? 298 : 368;
      const compact =
        Math.min(w, h) < side + 16 ||
        parseFloat(getComputedStyle(box).fontSize) > 17;
      box.classList.toggle("compact", compact);
      box.style.width = Math.min(w - 16, side) + "px";
      box.style.maxHeight = h - 16 + "px";
      const dim = box.getBoundingClientRect();
      box.style.left =
        (v?.offsetLeft ?? 0) +
        Math.max(8, Math.min(x - dim.width / 2, w - dim.width - 8)) +
        "px";
      box.style.top =
        (v?.offsetTop ?? 0) +
        Math.max(8, Math.min(y - dim.height / 2, h - dim.height - 8)) +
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
  const slots = level === "main" ? 6 : entries.length;
  const radius = level === "main" ? 99 : 134;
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
        {entries.map(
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
            const angle = (2 * Math.PI * slot) / slots;
            return (
              <button
                type="button"
                key={level + slot}
                className={danger ? "destructive" : ""}
                title={title ?? label}
                aria-label={title ?? label}
                aria-pressed={swatch ? current : undefined}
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
                  <span className="ring-swatch" style={{ background: swatch }}>
                    {current && <Check />}
                  </span>
                ) : (
                  <Icon aria-hidden />
                )}
                {label}
              </button>
            );
          },
        )}
      </div>
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
