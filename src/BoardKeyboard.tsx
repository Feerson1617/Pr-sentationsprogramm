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
      const available = Math.floor(Math.max(center, innerWidth - center) - 28);
      const minKeysWidth = 12 * 44 + 11 * 4 + 16;
      el.style.maxWidth = open && guest && available >= minKeysWidth
        ? available + "px" : "";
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
      const r = field.getBoundingClientRect();
      let top = r.top,
        bottom = r.bottom;
      if (guest) {
        top = r.top + guest.top * r.height;
        bottom = r.top + guest.bottom * r.height;
      }
      const selection = getSelection();
      if (
        field.isContentEditable &&
        selection?.rangeCount &&
        field.contains(selection.anchorNode)
      ) {
        const caret = selection.getRangeAt(0).getBoundingClientRect();
        if (caret.height) {
          top = caret.top;
          bottom = caret.bottom;
        }
      }
      let x = open
        ? (innerWidth - w) / 2
        : r.right + w + 8 < innerWidth
          ? r.right + 5
          : r.left - w - 5;
      if (open && guest) {
        // Keep the widget's central controls within reach when there is
        // room to put the keys on one side. Never move the widget itself.
        const right = innerWidth - w - 4;
        if (right >= center + 24) x = Math.min(right, r.right + 8);
        else if (4 + w <= center - 24) x = Math.max(4, r.left - w - 8);
      }
      const y = open
        ? formDialog ||
          innerHeight - bottom >= h + 10 ||
          innerHeight - bottom >= top
          ? innerHeight - h - 6
          : 6
        : top;
      el.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px";
      el.style.top = Math.max(4, Math.min(innerHeight - h - 4, y)) + "px";
    }
    // When a growing selection reaches the keys, move the keyboard only.
    // Preserve a deliberate manual placement through subsequent keystrokes.
    const follow = () => {
      if (!open || moved || formDialog || !field.isContentEditable) return;
      const selection = getSelection();
      if (!selection?.rangeCount || !field.contains(selection.anchorNode))
        return;
      const cursor = selection.getRangeAt(0).getBoundingClientRect();
      const bounds = el.getBoundingClientRect();
      if (
        cursor.height &&
        cursor.bottom >= bounds.top &&
        cursor.top <= bounds.bottom
      )
        place();
    };
    const grip = el.querySelector('[title="Tastatur verschieben"]');
    grip?.addEventListener("pointerdown", manual);
    document.addEventListener("selectionchange", follow);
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
      document.removeEventListener("selectionchange", follow);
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
