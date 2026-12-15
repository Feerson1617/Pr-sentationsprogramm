import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type Anchor = HTMLElement | { x: number; y: number };
export function Floating({
  anchor,
  children,
  close,
  className = "popup",
  label,
  focus = false,
}: {
  anchor: Anchor;
  children: ReactNode;
  close: () => void;
  className?: string;
  label?: string;
  focus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    finish = useRef(close);
  finish.current = close;
  const element = anchor instanceof HTMLElement ? anchor : null;
  const parent =
    element?.closest("dialog[open]") ??
    document.fullscreenElement ??
    document.body;
  useLayoutEffect(() => {
    const box = ref.current!,
      previous =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    function place() {
      if (element && (!element.isConnected||!element.getClientRects().length)) {
        finish.current();
        return;
      }
      const v = window.visualViewport,
        left = (v?.offsetLeft ?? 0) + 5,
        top = (v?.offsetTop ?? 0) + 5,
        width = (v?.width ?? innerWidth) - 10,
        height = (v?.height ?? innerHeight) - 10;
      const r = element?.getBoundingClientRect() ?? {
        left: (anchor as { x: number }).x,
        right: (anchor as { x: number }).x,
        top: (anchor as { y: number }).y,
        bottom: (anchor as { y: number }).y,
      };
      box.style.maxWidth = width + "px";
      box.style.maxHeight = height + "px";
      const gap = element ? 4 : 0;
      const x =
        r.left + box.offsetWidth <= left + width
          ? r.left
          : r.right - box.offsetWidth;
      const y =
        r.bottom + gap + box.offsetHeight <= top + height
          ? r.bottom + gap
          : r.top - gap - box.offsetHeight;
      box.style.left =
        Math.max(left, Math.min(x, left + width - box.offsetWidth)) + "px";
      box.style.top =
        Math.max(top, Math.min(y, top + height - box.offsetHeight)) + "px";
    }
    const away = (e: PointerEvent) => {
      if (
        !(e.target instanceof Element && e.target.closest("[data-board-keyboard]")) &&
        !box.contains(e.target as Node) &&
        !element?.contains(e.target as Node)
      )
        finish.current();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish.current();
        (element ?? (previous?.isConnected ? previous : null))?.focus({
          preventScroll: true,
        });
      }
    };
    place();
    if (focus)
      box
        .querySelector<HTMLElement>("button:not(:disabled),input,select")
        ?.focus({ preventScroll: true });
    const ro = new ResizeObserver(place);
    ro.observe(box);
    if (element) ro.observe(element);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    document.addEventListener("fullscreenchange", place);
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
      document.removeEventListener("fullscreenchange", place);
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", esc, true);
    };
  }, [
    element,
    element ? undefined : (anchor as { x: number }).x,
    element ? undefined : (anchor as { y: number }).y,
    focus,
  ]);
  return createPortal(
    <div
      ref={ref}
      className={className + " floating"}
      role={label ? "menu" : undefined}
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>,
    parent,
  );
}
