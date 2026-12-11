import { useEffect, useRef, type PointerEvent } from "react";
/** A deliberate hold opens the same menu as a secondary mouse click. */
export function useTouchMenu(
  open: (target: HTMLElement, x: number, y: number) => void,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    start = useRef({ x: 0, y: 0 });
  function cancel() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(() => cancel, []);
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      cancel();
      const node = e.target as HTMLElement;
      if (
        e.pointerType !== "touch" ||
        !e.isPrimary ||
        node.closest(
          ".table-edges,textarea,.board-input,.timer-hit,.adjustments,.resize,.object-quick,.turn-grip,.line-endpoint,.frame-edge,.app-grip,.slide-link,[contenteditable=true]",
        )
      )
        return;
      const x = e.clientX,
        y = e.clientY;
      start.current = { x, y };
      timer.current = setTimeout(() => open(node, x, y), 520);
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      if (
        Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6
      )
        cancel();
    },
    onPointerUpCapture: cancel,
    onPointerCancelCapture: cancel,
  };
}
