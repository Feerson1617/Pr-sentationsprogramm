import { webTrial } from "./web-file";
import { widgetField } from "./widget-keys";
import { KeyboardFormat } from "./KeyboardFormat";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Keyboard,
  Delete,
  ArrowBigUp,
  CornerDownLeft,
  GripHorizontal,
  ChevronDown,
  Undo2,
} from "lucide-react";

const alphabet = ["1234567890ß", "qwertzuiopü", "asdfghjklöä", "yxcvbnm,.-"];
const symbols = ['!"§$%&/()=?', "@€+*~#<>|°²", ":;_[]{}^'–³", "×÷±≤≥≠→←µπ"];
const editable = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement &&
  (!!widgetField(el) || el.isContentEditable ||
    ((el instanceof HTMLTextAreaElement ||
      (el instanceof HTMLInputElement &&
        ["text", "search", "email", "url", "tel", "number"].includes(
          el.type,
        ))) &&
      !el.readOnly &&
      !el.disabled));

/** Keep the actual editing host focused so Chromium owns caret, marks and history. */
export function BoardKeyboard({ live }: { live: boolean }) {
  const [field, setField] = useState<HTMLElement | null>(null),
    [open, show] = useState(false);
  const [shift, upper] = useState(false),
    [special, alt] = useState(false);
  const panel = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    function focus() {
      const el = document.activeElement;
      setField(editable(el) ? el : null);
      show(live);
      upper(false);
      alt(false);
    }
    function widgetFocus(event: Event) {
      const frame = (event as CustomEvent).detail;
      if (frame === document.activeElement && widgetField(frame)) focus();
      else setField(current => current === frame ? null : current);
    }
    document.addEventListener("folio-widget-focus", widgetFocus);
    function blur() {
      if (!editable(document.activeElement)) setField(null);
    }
    function later() {
      queueMicrotask(blur);
    }
    focus();
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", later);
    return () => {
      document.removeEventListener("folio-widget-focus", widgetFocus);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", later);
    };
  }, [live]);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !field) return;
    let moved = false;
    const manual = () => {
      moved = true;
    };
    const formDialog = field.closest<HTMLDialogElement>(
      "dialog.modal[open]:has(> form, > .live-measurements)",
    );

    function place() {
      if (!el || !field) return;
      if (!field.isConnected || !field.getClientRects().length) {
        setField(null);
        return;
      }
      const guest = widgetField(field);
      // The longest row has 12 keys. Even at 1024×768 we can often leave
      // the centre of a widget free without going below 44 px per key.
      const bounds = field.getBoundingClientRect();
      const center = bounds.left + bounds.width / 2;
      const minKeysWidth = 12 * 44 + 11 * 4 + 16;
      const lowField = open && !formDialog && !guest &&
        bounds.bottom > innerHeight - el.offsetHeight - 6;
      const available = guest
        ? Math.floor(Math.max(center, innerWidth - center) - 28)
        : Math.floor(Math.max(bounds.left, innerWidth - bounds.right) - 12);
      el.style.maxWidth = lowField || (open && guest && available >= minKeysWidth)
        ? Math.max(minKeysWidth, available) + "px" : "";
      const w = el.offsetWidth,
        h = el.offsetHeight;
      if (formDialog) {
        // Keep the form stationary between pointerdown (field blur) and click
        // on a submit button. The reservation lives with this dialog.
        if (open) {
          formDialog.style.setProperty("--board-keys", h + 12 + "px");
          field.scrollIntoView({ block: "nearest", inline: "nearest" });
        } else formDialog.style.removeProperty("--board-keys");
      }
      // Always start within reach at the bottom of a raised board. Leave
      // lower fields visible to one side when there is room. Typing must
      // never send the keyboard to the top or move the slide itself.
      const y = innerHeight - h - 6;
      let x = (innerWidth - w) / 2;
      if (lowField) {
        x = center <= innerWidth / 2 ? innerWidth - w - 4 : 4;
      } else if (open && guest) {
        const right = innerWidth - w - 4;
        if (right >= center + 24) x = Math.min(right, bounds.right + 8);
        else if (4 + w <= center - 24) x = Math.max(4, bounds.left - w - 8);
      }
      el.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px";
      el.style.top = Math.max(4, y) + "px";
    }
    const grip = el.querySelector('[title="Tastatur verschieben"]');
    grip?.addEventListener("pointerdown", manual);
    place();
    const observer = new ResizeObserver(() => {
      if (!moved || !field.isConnected) place();
    });
    observer.observe(el);
    observer.observe(field);
    document.addEventListener("folio-widget-focus", place);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      grip?.removeEventListener("pointerdown", manual);
      document.removeEventListener("folio-widget-focus", place);
      window.removeEventListener("resize", place);
    };
  }, [field, open]);
  if (!field) return null;
  const guest = widgetField(field);
  const numeric = guest?.number || field instanceof HTMLInputElement &&
    (field.type === "number" || ["decimal", "numeric"].includes(field.inputMode));
  function press(key: string) {
    if (!field || document.activeElement !== field) return;
    const shiftKey = shift;
    upper(false);
    if (field instanceof HTMLIFrameElement) {
      if (guest && widgetField(field) === guest)
        guest.port.postMessage({key,serial:guest.serial});
      return;
    }
    if (key === "Undo") {
      document.execCommand("undo");
      return;
    }
    const event = new KeyboardEvent("keydown", {
      key,
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    if (!field.dispatchEvent(event) || document.activeElement !== field) return;
    if (key === "Backspace") document.execCommand("delete");
    else if (key === "Enter") {
      if (field instanceof HTMLInputElement) field.blur();
      else if (field.isContentEditable)
        document.execCommand(shiftKey ? "insertLineBreak" : "insertParagraph");
      else document.execCommand("insertText", false, "\n");
    } else document.execCommand("insertText", false, key);
  }
  const keyButton = (
    key: string,
    label = key,
    icon?: React.ReactNode,
    action = () => press(key),
    active?: boolean,
  ) => (
    <button
      tabIndex={-1}
      key={label}
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={action}
    >
      {icon ?? key}
    </button>
  );
  return createPortal(
    <div
      data-board-keyboard=""
      aria-label="Bildschirmtastatur"
      role="group"
      ref={panel}
      className={"board-keyboard" + (open ? " expanded" : "")}
      onPointerDown={(e) => {
        // Cancelling a touch pointerdown suppresses WebKit's click. The
        // mousedown guard below still keeps the caret in the editing field.
        if (!webTrial() || e.pointerType === "mouse") e.preventDefault();
        e.stopPropagation();
      }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {!open ? (
        keyButton("", "Tastatur einblenden", <Keyboard />, () => show(true))
      ) : (
        <>
          <div className="key-header">
            {keyButton("Undo", "Eingabe rückgängig", <Undo2 />)}
            {!guest && <KeyboardFormat field={field} />}
            <div
              title="Tastatur verschieben"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const r = panel.current!.getBoundingClientRect();
                drag.current = { x: e.clientX - r.left, y: e.clientY - r.top };
              }}
              onLostPointerCapture={() => (drag.current = null)}
              onPointerMove={(e) => {
                const el = panel.current;
                if (!drag.current || !el) return;
                el.style.left =
                  Math.max(
                    0,
                    Math.min(
                      innerWidth - el.offsetWidth,
                      e.clientX - drag.current.x,
                    ),
                  ) + "px";
                el.style.top =
                  Math.max(
                    0,
                    Math.min(
                      innerHeight - el.offsetHeight,
                      e.clientY - drag.current.y,
                    ),
                  ) + "px";
              }}
            >
              <GripHorizontal />
            </div>
            {keyButton("", "Tastatur ausblenden", <ChevronDown />, () =>
              show(false),
            )}
          </div>
          {(numeric ? ["12345", "67890"] : special ? symbols : alphabet).map(
            (row, i) => (
              <div key={i}>
                {i === 3 &&
                  keyButton(
                    "",
                    "Umschalt",
                    <ArrowBigUp />,
                    () => upper(!shift),
                    shift,
                  )}
                {Array.from(row).map((ch) =>
                  keyButton(
                    shift && !special
                      ? ch === "ß"
                        ? "ẞ"
                        : ch.toUpperCase()
                      : ch,
                  ),
                )}
                {i === 0 && keyButton("Backspace", "Rücktaste", <Delete />)}
              </div>
            ),
          )}
          <div>
            {numeric ? (
              <>
                {!guest && keyButton("-")}
                {!guest && keyButton(field instanceof HTMLInputElement && field.type === "number" ? "." : ",", "Dezimaltrennzeichen", ",")}
              </>
            ) : (
              <>
                {keyButton(
                  special ? "ABC" : "#+=",
                  "Zeichen wechseln",
                  undefined,
                  () => alt(!special),
                  special,
                )}
                {keyButton(" ", "Leerzeichen", "Leerzeichen")}
              </>
            )}
            {keyButton("Enter", "Eingabetaste", <CornerDownLeft />)}
          </div>
        </>
      )}
    </div>,
    field.closest("dialog[open]") ??
      document.fullscreenElement ??
      document.body,
  );
}
