import { useRef, useEffect } from "react";
import {
  eraseHit,
  inkColor,
  strokeItem,
  type BoardTool,
  type Point,
} from "./board";
import type { Item } from "./model";
export interface BoardInputProps {
  tool: Exclude<BoardTool, "select">;
  color: string;
  width: number;
  items: Item[];
  commit: (stroke: Item | null, erased: Set<string>) => void;
}
export function BoardInput({
  tool,
  color,
  width,
  items,
  commit,
}: BoardInputProps) {
  const svg = useRef<SVGSVGElement>(null),
    preview = useRef<SVGPolylineElement>(null),
    spot = useRef<SVGCircleElement>(null);
  const active = useRef<number | null>(null),
    points = useRef<Point[]>([]),
    removed = useRef(new Set<string>()),
    marked = useRef<Element[]>([]),
    raf = useRef(0);
  function reset() {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    active.current = null;
    points.current = [];
    removed.current = new Set();
    for (const el of marked.current) el.removeAttribute("data-erasing");
    marked.current = [];
    preview.current?.points.clear();
    spot.current?.setAttribute("visibility", "hidden");
  }
  useEffect(() => reset, [tool]);
  function sample(e: React.PointerEvent<SVGSVGElement>) {
    const el = svg.current!,
      r = el.getBoundingClientRect(),
      board = el.parentElement!,
      sx = board.clientWidth / r.width,
      sy = board.clientHeight / r.height;
    const samples = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const event of [...samples, e.nativeEvent]) {
      const point: Point = [
          Math.round((event.clientX - r.left) * sx * 10) / 10,
          Math.round((event.clientY - r.top) * sy * 10) / 10,
        ],
        prev = points.current.at(-1);
      if (tool === "laser") {
        spot.current?.setAttribute("cx", String(point[0]));
        spot.current?.setAttribute("cy", String(point[1]));
        spot.current?.setAttribute("visibility", "visible");
        continue;
      }
      if (prev && Math.hypot(prev[0] - point[0], prev[1] - point[1]) < 0.7)
        continue;
      if (tool === "eraser") {
        for (const it of items)
          if (
            !removed.current.has(it.id) &&
            eraseHit(it, prev ?? point, point, 9 * sx)
          ) {
            removed.current.add(it.id);
            const node = board.querySelector(
              '[data-item="' + CSS.escape(it.id) + '"]',
            );
            if (node) {
              node.setAttribute("data-erasing", "");
              marked.current.push(node);
            }
          }
      }
      points.current.push(point);
    }
    if ((tool === "pen" || tool === "marker") && !raf.current)
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        const line = preview.current,
          canvas = svg.current;
        if (!line || !canvas) return;
        for (
          let i = line.points.numberOfItems;
          i < points.current.length;
          i++
        ) {
          const p = canvas.createSVGPoint();
          [p.x, p.y] = points.current[i];
          line.points.appendItem(p);
        }
      });
  }
  return (
    <svg
      ref={svg}
      aria-label="Tafeleingabe"
      className={"board-input " + tool}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (active.current !== null || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        sample(e);
      }}
      onPointerMove={(e) => {
        if (
          active.current === e.pointerId ||
          (tool === "laser" &&
            active.current === null &&
            e.pointerType === "mouse")
        )
          sample(e);
      }}
      onPointerLeave={() => {
        if (active.current === null)
          spot.current?.setAttribute("visibility", "hidden");
      }}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      onPointerUp={(e) => {
        if (active.current !== e.pointerId) return;
        sample(e);
        if ((tool === "pen" || tool === "marker") && points.current.length)
          commit(strokeItem(points.current, tool, color, width), new Set());
        else if (removed.current.size) commit(null, removed.current);
        reset();
      }}
    >
      <polyline
        ref={preview}
        fill="none"
        stroke={inkColor(color, tool === "marker")}
        strokeWidth={width}
        strokeOpacity={tool === "marker" ? 0.7 : 1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        ref={spot}
        visibility="hidden"
        r="9"
        fill="#f54242"
        stroke="white"
        strokeWidth="2"
      />
    </svg>
  );
}
