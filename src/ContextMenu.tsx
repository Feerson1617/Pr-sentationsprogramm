import type { ReactNode } from "react";
import { Floating } from "./Floating";
export function ContextMenu({
  x,
  y,
  close,
  quick = false,
  children,
}: {
  x: number;
  y: number;
  close: () => void;
  quick?: boolean;
  children: ReactNode;
}) {
  return (
    <Floating
      anchor={{ x, y }}
      close={close}
      className={"context-menu" + (quick ? " quick-object-menu" : "")}
      label={quick ? "Elementaktionen" : "Kontextmenü"}
      focus
    >
      <div
        className="menu-commands"
        onKeyDown={(e) => {
          if (
            (e.target as Element).closest(
              "input,textarea,select,[contenteditable=true]",
            )
          )
            return;
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          e.stopPropagation();
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "button:not(:disabled)",
            ),
          ).filter((b) => b.getClientRects().length);
          const next =
            buttons.indexOf(document.activeElement as HTMLButtonElement) +
            (e.key === "ArrowDown" ? 1 : -1);
          buttons[(next + buttons.length) % buttons.length]?.focus();
        }}
      >
        {children}
      </div>
    </Floating>
  );
}
