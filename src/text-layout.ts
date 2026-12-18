import type { Item } from "./model";
import { labelBox, lineLabelPlacement } from "./shape-label";
import { isLine } from "./connectors";
let probe: HTMLDivElement | undefined;
const cache = new Map<string, { w: number; h: number }>();
if (typeof document !== "undefined")
  document.fonts?.addEventListener("loadingdone", () => cache.clear());
export function layoutBody(it: Item, width: number) {
  if (!probe?.isConnected) {
    probe = document.createElement("div");
    probe.className = "text-body";
    probe.setAttribute("aria-hidden", "true");
    probe.inert = true;
    document.body.append(probe);
  }
  Object.assign(probe.style, {
    position: "fixed",
    left: "0",
    top: "0",
    visibility: "hidden",
    pointerEvents: "none",
    width: width + "px",
    height: "auto",
    maxHeight: "none",
    overflow: "visible",
    overflowWrap: it.kind === "shape" ? "anywhere" : "break-word",
    padding: isLine(it) ? "0 .16em" : "0",
    fontFamily:
      JSON.stringify(it.font || "DM Sans") + ', "STIX Two Text", sans-serif',
    fontSize:
      it.size != null || it.kind === "shape"
        ? (it.size ?? 26) + "px"
        : "inherit",
    lineHeight:
      it.leading != null
        ? String(it.leading)
        : it.kind === "shape"
          ? "1.15"
          : "normal",
    fontWeight: String(it.weight ?? 400),
    color: it.color,
    textAlign: it.align ?? (it.kind === "shape" ? "center" : "left"),
  });
  if (probe.innerHTML !== (it.html ?? "")) probe.innerHTML = it.html ?? "";
  return probe;
}
function need(it: Item) {
  const box = it.kind === "shape" ? labelBox(it) : it;
  const key = JSON.stringify([
    it.kind,
    it.shape,
    it.font,
    it.size,
    it.leading,
    it.weight,
    it.html,
    box.w,
  ]);
  let value = cache.get(key);
  if (!value) {
    const el = layoutBody(it, box.w);
    value = {
      w: el.scrollWidth,
      h: Math.max(el.scrollHeight, el.getBoundingClientRect().height),
    };
    if (cache.size > 240) cache.clear();
    cache.set(key, value);
  }
  return { box, value };
}
export function fitsText(it: Item, before?: Item) {
  if (
    !it.html ||
    (it.kind !== "text" && it.kind !== "shape") ||
    typeof document === "undefined" ||
    !document.body
  )
    return true;
  const { box, value } = need(it);
  const fitsWidth = value.w <= Math.ceil(box.w),
    excessH = value.h - box.h;
  if (fitsWidth && excessH <= 0.02) return true;
  if (!before) return false;
  // An imported frame may already clip its text. Allow partial repairs
  // without introducing or increasing clipping on either axis.
  const old = need(before);
  return (
    (fitsWidth || value.w - box.w <= old.value.w - old.box.w) &&
    excessH <= Math.max(0.02, old.value.h - old.box.h)
  );
}
export function growText(it: Item) {
  if (
    !it.html ||
    (it.kind !== "text" && it.kind !== "shape") ||
    typeof document === "undefined" ||
    !document.body
  )
    return it;
  for (let n = 0; n < 4; n++) {
    const { box, value } = need(it);
    if (value.w > Math.ceil(box.w)) {
      it.w = Math.min(
        1e6,
        Math.ceil((it.w * (value.w + 1)) / Math.max(1, box.w)),
      );
      continue;
    }
    // A scaled, editable list can reserve extra device pixels below its last
    // baseline for the caret. Leave this space only when growing a list.
    const inset = /<(?:ol|ul)\b/i.test(it.html) ? 4 : 0;
    if (value.h + inset <= box.h + 0.02) break;
    if (isLine(it)) it.labelHeight = Math.min(1e6, Math.ceil(value.h + inset));
    else
      it.h = Math.min(
        1e6,
        Math.ceil((it.h * (value.h + inset + 0.5)) / Math.max(1, box.h)),
      );
  }
  return it;
}
// Chromium lays out each list and mixed-format text run. Reuse its glyph positions in the small catalogue image.
export function drawList(c: CanvasRenderingContext2D, it: Item) {
  const box =
      it.kind === "shape" ? labelBox(it) : { x: 0, y: 0, w: it.w, h: it.h },
    el = layoutBody(it, box.w),
    r = el.getBoundingClientRect();
  const off =
    it.kind === "shape"
      ? Math.max(0, box.h - r.height) *
        (isLine(it) ? .5 : it.verticalAlign === "top"
          ? 0
          : it.verticalAlign === "bottom"
            ? 1
            : 0.5)
      : 0;
  c.save();
  c.translate(box.x + box.w / 2, box.y + box.h / 2);
  if (isLine(it)) c.rotate(lineLabelPlacement(it).angle * Math.PI / 180);
  c.translate(-box.w / 2, -box.h / 2);
  c.beginPath();
  c.rect(0, 0, box.w, box.h);
  c.clip();
  c.translate(0, off);
  c.textAlign = "left";
  c.textBaseline = "middle";
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
    range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement!);
    c.fillStyle = style.color;
    c.font =
      style.fontStyle +
      " " +
      style.fontWeight +
      " " +
      style.fontSize +
      " " +
      style.fontFamily;
    let i = 0;
    for (const glyph of node.textContent ?? "") {
      range.setStart(node, i);
      i += glyph.length;
      range.setEnd(node, i);
      const b = range.getBoundingClientRect();
      if (b.width) {
        c.fillText(glyph, b.x - r.x, b.y - r.y + b.height / 2);
        if (node.parentElement?.closest("u"))
          c.fillRect(
            b.x - r.x,
            b.y - r.y + b.height * 0.86,
            b.width,
            Math.max(1, parseFloat(style.fontSize) / 18),
          );
      }
    }
  }
  for (const li of el.querySelectorAll("li")) {
    const b = li.getBoundingClientRect(),
      s = getComputedStyle(li),
      size = parseFloat(s.fontSize);
    c.fillStyle = s.color;
    c.font = size + "px " + s.fontFamily;
    c.fillText(
      li.parentElement?.tagName === "OL"
        ? Array.from(li.parentElement.children).indexOf(li) + 1 + "."
        : "•",
      b.x - r.x - size * 0.8,
      b.y - r.y + parseFloat(s.lineHeight) / 2,
    );
  }
  c.restore();
}
