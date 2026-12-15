import type { LabelStyle } from "./label-style";

// Bind a plain field to its own model property. No inferred object IDs, selected
// items, or global selection are consulted when a formatting key is pressed.
type Binding = { style: LabelStyle; apply: (patch: LabelStyle) => void };
const fields = new WeakMap<HTMLElement, Binding>();
export function labelRef(style: LabelStyle, apply: Binding["apply"]) {
  return (el: HTMLElement | null) => {
    if (!el) return;
    fields.set(el, { style, apply });
    if (document.activeElement === el)
      el.dispatchEvent(new Event("folio-format"));
    return () => {
      fields.delete(el);
    };
  };
}
const pending = new WeakMap<
  HTMLElement,
  { size: number; previous: Set<Element> }
>();
function hex(value: string) {
  if (/^#[a-f0-9]{6}$/i.test(value)) return value.toLowerCase();
  const rgb = value.match(/\d+/g);
  return rgb?.length === 3
    ? "#" + rgb.map((v) => Number(v).toString(16).padStart(2, "0")).join("")
    : "#252821";
}
export function fieldFormat(el: HTMLElement): Binding | undefined {
  if (!el.isConnected || document.activeElement !== el) return;
  const binding = fields.get(el);
  if (binding) return binding;
  const selection = window.getSelection();
  if (
    !el.isContentEditable ||
    !selection?.rangeCount ||
    !el.contains(selection.anchorNode) ||
    !el.contains(selection.focusNode)
  )
    return;
  const range = selection.getRangeAt(0);
  let start = range.startContainer;
  if (start.nodeType === Node.ELEMENT_NODE)
    start = start.childNodes[range.startOffset] ?? start.lastChild ?? start;
  const computed = getComputedStyle(
    start instanceof Element ? start : (start.parentElement ?? el),
  );
  return {
    style: {
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      size: pending.get(el)?.size ?? Math.round(parseFloat(computed.fontSize)),
      color: hex(document.queryCommandValue("foreColor") || computed.color),
    },
    apply(patch) {
      if (patch.size !== undefined) {
        if (!Number.isInteger(patch.size) || patch.size < 6 || patch.size > 160)
          return;
        // Chromium applies the command to the selection, or to the next typed
        // run at a caret. Convert only those new tags to an exact pixel size.
        pending.set(el, {
          size: patch.size,
          previous: new Set(el.querySelectorAll('font[size="7"]')),
        });
        document.execCommand("fontSize", false, "7");
      } else if (patch.color)
        document.execCommand("foreColor", false, patch.color);
      else
        for (const cmd of ["bold", "italic", "underline"] as const)
          if (patch[cmd] !== undefined) document.execCommand(cmd);
    },
  };
}
export function settleSize(el: HTMLElement) {
  const next = pending.get(el);
  if (!next) return;
  for (const font of el.querySelectorAll<HTMLElement>('font[size="7"]')) {
    if (next.previous.has(font)) continue;
    font.removeAttribute("size");
    font.style.fontSize = next.size + "px";
    pending.delete(el);
  }
}
export function clearPendingSize(el: HTMLElement) {
  pending.delete(el);
}
