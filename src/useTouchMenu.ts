import { useEffect, useRef, type PointerEvent } from "react";

/** Real controls keep their primary action even when touched for longer. */
export function excludesTouchMenu(target: Element) {
  return !!target.closest(
    "button,input,textarea,select,option,a[href],[role=button],[contenteditable=true]," +
    "video,audio,iframe,.app-viewport,.camera-tools,.local-playback,.media-tools," +
    ".table-edges,.board-input,.timer-hit,.adjustments,.frame-edge",
  );
}

/** A deliberate hold on the object itself opens its secondary-click menu. */
export function useTouchMenu(
  open: (target: Element, x: number, y: number) => void,
  scope: string,
  canOpen: (target: Element) => boolean = (target) => !excludesTouchMenu(target),
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ pointer: number; x: number; y: number } | null>(null);
  function cancel() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }
  useEffect(() => {
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [scope]);
  function finish(e: PointerEvent) {
    if (start.current?.pointer === e.pointerId) cancel();
  }
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !e.isPrimary || e.button !== 0) return;
      cancel();
      const node = e.target as Element;
      if (!canOpen(node)) return;
      const x = e.clientX, y = e.clientY;
      start.current = { pointer: e.pointerId, x, y };
      timer.current = setTimeout(() => {
        cancel();
        if (node.isConnected) open(node, x, y);
      }, 520);
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      const active = start.current;
      if (active?.pointer === e.pointerId &&
          Math.hypot(e.clientX - active.x, e.clientY - active.y) > 6)
        cancel();
    },
    onPointerUpCapture: finish,
    onPointerCancelCapture: finish,
    onLostPointerCaptureCapture: finish,
  };
}
