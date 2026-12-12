import { useTouchMenu } from "./useTouchMenu";
import { useEffect, useRef } from "react";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  PanelBottomClose,
} from "lucide-react";
import type { Doc } from "./model";
import { FittedSlide } from "./SlideView";
import { IconButton } from "./ui";
export function Filmstrip({
  doc,
  index,
  go,
  chosen,
  choose,
  add,
  move,
  close,
  context,
}: {
  doc: Doc;
  index: number;
  go: (n: number) => void;
  chosen: string[];
  choose: (n: number, toggle?: boolean, range?: boolean) => void;
  add: () => void;
  move: (from: number, to: number) => void;
  close: () => void;
  context: (x: number, y: number, n: number) => void;
}) {
  const row = useRef<HTMLDivElement>(null),
    dragging = useRef(-1);
  useEffect(() => {
    row.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index, doc.slides.length]);
  const consumed = useRef(0);
  const touchMenu = useTouchMenu((target, x, y) => {
    const thumb = target.closest<HTMLElement>("[data-slide]");
    if (thumb) {
      consumed.current = performance.now() + 900;
      context(x, y, Number(thumb.dataset.slide));
    }
  }, [doc.id, index, ...doc.slides.map((s) => s.id)].join(":"),
    // Thumbnails are deliberately menu-capable buttons; navigation controls are not.
    (target) => !!target.closest("button.thumb[data-slide]"),
  );
  return (
    <nav {...touchMenu} className="filmstrip" aria-label="Foliennavigation">
      <IconButton title="Neue Folie" onClick={add}>
        <Plus />
      </IconButton>
      <div
        className="film-frames"
        ref={row}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX))
            e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
        {doc.slides.map((s, n) => (
          <button
            key={s.id}
            title={"Folie " + (n + 1) + " · " + s.name}
            data-slide={n}
            className={
              "thumb" +
              (index === n ? " current" : "") +
              (chosen.includes(s.id) ? " chosen" : "")
            }
            aria-pressed={chosen.includes(s.id)}
            aria-current={index === n ? "page" : undefined}
            aria-label={"Folie " + (n + 1)}
            draggable
            onDragStart={(e) => {
              dragging.current = n;
              e.dataTransfer.setData("text/plain", s.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragEnd={() => (dragging.current = -1)}
            onDrop={(e) => {
              e.preventDefault();
              if (dragging.current >= 0 && dragging.current !== n)
                move(dragging.current, n);
              dragging.current = -1;
            }}
            onPointerDown={(e) => {
              if (e.pointerType !== "touch") consumed.current = 0;
              if (e.ctrlKey && e.button === 0) {
                e.preventDefault();
                consumed.current = performance.now() + 900;
                context(e.clientX, e.clientY, n);
              }
            }}
            onClick={(e) => {
              if (!e.ctrlKey && performance.now() >= consumed.current)
                choose(n, e.metaKey, e.shiftKey);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              context(e.clientX, e.clientY, n);
            }}
            onKeyDown={(e) => {
              if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
                e.preventDefault();

                const b = e.currentTarget.getBoundingClientRect();
                context(b.x, b.y, n);
              }
            }}
          >
            <span
              className="thumb-picture"
              style={{ aspectRatio: doc.width / doc.height }}
            >
              <FittedSlide doc={doc} slide={s} />
            </span>
            <span className="thumb-number">{n + 1}</span>
          </button>
        ))}
      </div>
      <div className="film-controls">
        <IconButton
          title="Vorherige Folie"
          disabled={!index}
          onClick={() => go(index - 1)}
        >
          <ChevronLeft />
        </IconButton>
        <IconButton
          title="Nächste Folie"
          disabled={index === doc.slides.length - 1}
          onClick={() => go(index + 1)}
        >
          <ChevronRight />
        </IconButton>
        <IconButton title="Foliennavigation ausblenden" onClick={close}>
          <PanelBottomClose />
        </IconButton>
      </div>
    </nav>
  );
}
