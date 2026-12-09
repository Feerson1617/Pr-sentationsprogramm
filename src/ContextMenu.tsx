import { useLayoutEffect, useRef, type ReactNode } from "react";
export function ContextMenu({
  x,
  y,
  close,
  children,
}: {
  x: number;
  y: number;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.style.left =
      Math.max(4, Math.min(x, innerWidth - el.offsetWidth - 5)) + "px";
    el.style.top =
      Math.max(4, Math.min(y, innerHeight - el.offsetHeight - 5)) + "px";
    el.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const away = (e: PointerEvent) => {
      if (!el.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", esc, true);
    };
  }, [x, y]);
  return (
    <div
      ref={ref}
      className="context-menu"
      role="menu"
      aria-label="Kontextmenü"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          e.stopPropagation();
          const items = Array.from(
            ref.current!.querySelectorAll<HTMLButtonElement>(
              "button:not(:disabled)",
            ),
          );
          const n = items.indexOf(document.activeElement as HTMLButtonElement);
          items[
            (n + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
          ]?.focus();
        }
      }}
    >
      {children}
    </div>
  );
}
