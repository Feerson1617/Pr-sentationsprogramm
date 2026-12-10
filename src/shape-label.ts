import type { Item } from "./model";
import { vertices, isLine } from "./connectors";
// A straight or elbow connector carries its caption halfway along the actual path.
export function labelBox(it: Item) {
  if (isLine(it)) {
    const pts = vertices(it),
      segments = pts
        .slice(1)
        .map((b, i) => Math.hypot(b.x - pts[i].x, b.y - pts[i].y));
    const length = segments.reduce((a, b) => a + b, 0);
    let remain = length / 2,
      p = pts[0];
    for (let i = 0; i < segments.length; i++) {
      if (remain <= segments[i] && segments[i] > 0) {
        const t = remain / segments[i];
        p = {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
        };
        break;
      }
      remain -= segments[i];
    }
    const size = it.size ?? 26,
      w = Math.max(4 * size, Math.min(length * 0.88, 20 * size)),
      h = Math.max(4.8 * size, it.labelHeight ?? 0);
    return { x: p.x - w / 2, y: p.y - h / 2, w, h };
  }
  const [l, t, b] =
    it.shape === "ellipse"
      ? [0.15, 0.15, 0.15]
      : it.shape === "triangle"
        ? [0.27, 0.48, 0.08]
        : [0.06, 0.06, 0.06];
  return {
    x: it.w * l,
    y: it.h * t,
    w: it.w * (1 - l * 2),
    h: it.h * (1 - t - b),
  };
}

// Preserve paragraph breaks and wrap at words, including long labels with no spaces.
export function wrapCaption(
  text: string,
  width: number,
  measure: (value: string) => number,
) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\n$/, "").split("\n")) {
    let line = "";
    for (const word of paragraph.trimEnd().split(/(\s+)/).filter(Boolean)) {
      if (line && measure(line + word) > width) {
        lines.push(line.trimEnd());
        line = "";
      }
      if (!line && !word.trim()) continue;
      if (measure(word) <= width) {
        line += word;
        continue;
      }
      for (const ch of word) {
        if (line && measure(line + ch) > width) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
