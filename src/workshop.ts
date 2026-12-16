import { validLabelFields, type LabelStyle } from "./label-style";
import { fonts } from "./fonts";

export type Card = {
  cover?: boolean;
  id: string;
  text: string;
  color: string;
  style: LabelStyle & { font?: string; align?: "left" | "center" | "right" };
  // Only this signed coordinate contributes to the balance. null = tray.
  position: number | null;
  category?: string;
};
export type KeyEntry = {
  cover?: boolean;
  id: string;
  name: string;
  color: string;
  symbol?: string;
};
export type Workshop = {
  version: 1;
  mode: "balance" | "sort" | "living" | "key";
  title: string;
  sides: [string, string];
  cards: Card[];
  preset?: Pick<Card, "color" | "style">;
  legend: KeyEntry[];
  categories: KeyEntry[];
  arrangement: "columns" | "rows" | "grid" | "placemat" | "swot" | "venn";
  swot?: { axes: string[]; terms: string[]; english: boolean };
  alpha?: number;
  // Presence identifies a horizontal position scale, even without a label.
  midpoint?: string;
};
export const newId = () => crypto.randomUUID();
export const entry = (name: string, color: string): KeyEntry => ({
  id: newId(),
  name,
  color,
});
export const cardColors = [
  "#397658",
  "#3769ac",
  "#b27728",
  "#964659",
  "#7154a5",
  "#29838b",
];
export function newCard(text = ""): Card {
  return { id: newId(), text, color: cardColors[0], style: {}, position: null };
}
export function workshop(mode: Workshop["mode"]): Workshop {
  const data: Workshop = {
    version: 1,
    mode,
    title:
      mode === "balance"
        ? "Leitfrage"
        : mode === "living"
          ? "Aussagen"
          : mode === "key"
            ? "Legende"
            : "Sortierboard",
    sides: ["Pro", "Contra"],
    cards: [],
    categories: [],
    arrangement: "columns",
    legend: [entry("Grün", cardColors[0]), entry("Blau", cardColors[1])],
  };
  return mode === "sort"
    ? template(data, "Meinung, Tatsache und Bewertung")
    : data;
}
const hex = (c: unknown) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c);
const label = (s: unknown, n = 180) => typeof s === "string" && s.length <= n;
const unique = (parts: KeyEntry[] | Card[]) =>
  Array.isArray(parts) &&
  parts.every(
    (p) =>
      p &&
      label(p.id, 100) &&
      p.id &&
      hex(p.color) &&
      (p.cover === undefined || typeof p.cover === "boolean"),
  ) &&
  new Set(parts.map((p) => p.id)).size === parts.length;
export function validLegend(parts: KeyEntry[]) {
  return unique(parts) && parts.every((e) => label(e.name));
}
export function validWorkshop(b: Workshop | undefined) {
  if (
    !b ||
    b.version !== 1 ||
    !["balance", "sort", "key", "living"].includes(b.mode) ||
    !label(b.title) ||
    !Array.isArray(b.sides) ||
    b.sides.length !== 2 ||
    !b.sides.every((s) => label(s)) ||
    !validLegend(b.legend) ||
    !validLegend(b.categories) ||
    !unique(b.cards) ||
    !["columns", "rows", "grid", "placemat", "swot", "venn"].includes(
      b.arrangement,
    )
  )
    return false;
  if (
    b.mode === "sort"
      ? !b.categories.length ||
        (b.arrangement === "placemat" && b.categories.length !== 5)
      : b.categories.length > 0
  )
    return false;
  if (b.midpoint !== undefined && (b.mode !== "balance" || !label(b.midpoint)))
    return false;
  if (
    b.alpha !== undefined &&
    (!Number.isFinite(b.alpha) || b.alpha < 0 || b.alpha > 1)
  )
    return false;
  if (
    b.arrangement === "venn" &&
    (b.mode !== "sort" || b.categories.length !== 3)
  )
    return false;
  if (b.arrangement === "swot") {
    const meta = b.swot;
    if (
      b.mode !== "sort" ||
      b.categories.length !== 4 ||
      !meta ||
      typeof meta.english !== "boolean" ||
      ![meta.axes, meta.terms].every(
        (a) => Array.isArray(a) && a.length === 4 && a.every((v) => label(v)),
      )
    )
      return false;
  } else if (b.swot !== undefined) return false;
  if (
    b.preset !== undefined &&
    (!b.preset ||
      !hex(b.preset.color) ||
      !validWorkshop({
        ...b,
        preset: undefined,
        cards: [{ ...newCard(), style: b.preset.style }],
      }))
  )
    return false;
  const ids = new Set(b.categories.map((z) => z.id));
  if (ids.has("tray") || ids.has("beam")) return false;
  return (
    (b.mode === "sort" || b.mode === "balance" || !b.cards.length) &&
    b.cards.every(
      (c) =>
        label(c.text, 10000) &&
        c.style &&
        typeof c.style === "object" &&
        !Array.isArray(c.style) &&
        validLabelFields(c.style) &&
        (c.style.size === undefined || c.style.size <= 60) &&
        (c.style.font === undefined || fonts.some((f) => f === c.style.font)) &&
        (c.style.align === undefined ||
          ["left", "center", "right"].includes(c.style.align)) &&
        (c.category === undefined || ids.has(c.category)) &&
        (c.position === null ||
          (b.mode === "balance" &&
            Number.isFinite(c.position) &&
            Math.abs(c.position) <= 1)),
    )
  );
}

export type Box = { x: number; y: number; w: number; h: number };
export type Placement = Box & {
  card: Card;
  page: number;
  zone: string;
  lines: string[];
};
export type Zone = Box & { id: string; name: string; color: string };
export const tray = "tray";
export function inclination(cards: Card[]) {
  // Kahan summation keeps cancellation stable even in large groups.
  let t = 0,
    correction = 0;
  for (const c of cards) {
    const value = (c.position ?? 0) - correction,
      next = t + value;
    correction = next - t - value;
    t = next;
  }
  return Math.tanh(t * 0.55);
}
export function balancePosition(x: number, center: number, radius: number) {
  return Math.max(-1, Math.min(1, (x - center) / radius));
}
let canvas: CanvasRenderingContext2D | null;
const widthCache = new Map<string, number>();
function cardFont(c: Card) {
  const { size = 21, bold, italic, font = fonts[0] } = c.style;
  return (
    (italic ? "italic " : "") +
    (bold ? "700 " : "400 ") +
    size +
    "px " +
    JSON.stringify(font)
  );
}
// Page breaks must be computed with the same fonts as the printed cards,
// including styles used only on a later slide.
export async function prepareCardFonts(boards: Workshop[]) {
  const styles = new Set(boards.flatMap((b) => b.cards.map(cardFont)));
  if (!styles.size) return;
  await Promise.all([...styles].map((spec) => document.fonts.load(spec, "Aβ")));
  widthCache.clear();
}
function wrapCard(c: Card, w: number) {
  const spec = cardFont(c);
  const size = c.style.size ?? 21;
  if (!canvas && typeof document !== "undefined") {
    canvas = document.createElement("canvas").getContext("2d");
    document.fonts?.addEventListener("loadingdone", () => widthCache.clear());
  }
  if (canvas) canvas.font = spec;
  const span = (s: string) => {
    const key = spec + "|" + s;
    let width = widthCache.get(key);
    if (width === undefined) {
      width = canvas?.measureText(s).width ?? Array.from(s).length * size * 0.6;
      if (widthCache.size > 4000) widthCache.clear();
      widthCache.set(key, width);
    }
    return width;
  };
  const lines: string[] = [];
  for (const text of c.text.split("\n")) {
    let cur = "";
    for (const chunk of text.split(/(\s+)/u)) {
      if (cur && span(cur + chunk) > w - 26) {
        lines.push(cur.trimEnd());
        cur = "";
      }
      if (!cur && !chunk.trim()) continue;
      if (span(chunk) > w - 26) {
        for (const ch of Array.from(chunk)) {
          if (cur && span(cur + ch) > w - 26) {
            lines.push(cur);
            cur = "";
          }
          cur += ch;
        }
      } else cur += chunk;
    }
    lines.push(cur.trimEnd());
  }
  return { lines };
}
// A long contribution can continue on another view, without changing its identity or weight.
function* fragments(c: Card, width: number, available: number) {
  const { lines } = wrapCard(c, width);
  const lh = (c.style.size ?? 21) * 1.23;
  const n = Math.max(1, Math.floor((available - 22) / lh));
  for (let i = 0; i < lines.length; i += n) {
    const part = lines.slice(i, i + n);
    yield {
      lines: part,
      ch: Math.min(available, Math.max(52, Math.ceil(part.length * lh) + 22)),
    };
  }
}
export function workshopLayout(b: Workshop, w: number, h: number, batch = 0) {
  const main = w - 258,
    center = main / 2,
    radius = Math.max(1, center - 126),
    baseline = h - 142;
  const slope =
    b.midpoint !== undefined
      ? 0
      : (inclination(b.cards) * Math.min(86, h * 0.119)) / (main / 2);
  const beam = (x: number) => baseline + (x - center) * slope;
  const zones: Zone[] = [
    {
      id: tray,
      name: "Ablage",
      color: "#718078",
      x: main + 8,
      y: 64,
      w: 242,
      h: h - 82,
    },
  ];
  const places: Placement[] = [];
  const pageCount = new Map<string, number>();
  if (b.mode === "sort") {
    const { size } = batches(b),
      set = b.categories.slice(batch * size, (batch + 1) * size);
    const n = set.length,
      cols =
        b.arrangement === "columns"
          ? n
          : b.arrangement === "rows"
            ? 1
            : Math.ceil(Math.sqrt(n)),
      rows = Math.ceil(n / cols);
    const a = main - 24,
      v = h - 84;
    set.forEach((g, i) => {
      const col = i % cols,
        row = Math.floor(i / cols);
      const [x, y, dx, dy] =
        b.arrangement === "placemat"
          ? [
              [0, 0, 0.33, 1],
              [0.33, 0, 0.34, 0.3],
              [0.67, 0, 0.33, 1],
              [0.33, 0.7, 0.34, 0.3],
              [0.33, 0.3, 0.34, 0.4],
            ][i]
          : [col / cols, row / rows, 1 / cols, 1 / rows];
      if (b.arrangement === "swot") {
        const width = (a - 101) / 2,
          height = (v - 51) / 2;
        zones.push({
          ...g,
          name: zoneName(b, i),
          x: 109 + col * width,
          y: 108 + row * height,
          w: width - 6,
          h: height - 6,
        });
        return;
      }
      if (b.arrangement === "venn") {
        const { left, right, overlap } = vennShapes(main, h);
        const edge =
          i === 0 ? left.x : i === 1 ? right.x : overlap.x + overlap.w;
        const span = i === 1 ? overlap.w : right.x - left.x;
        zones.push({
          ...g,
          x: edge + 6,
          w: span - 12,
          y: left.y + 32,
          h: left.h - 64,
        });
        return;
      }
      zones.push({
        ...g,
        x: 12 + x * a,
        y: 64 + y * v,
        w: dx * a - 6,
        h: dy * v - 6,
      });
    });
  }
  // Page breaks are a view concern. Keep the chosen x, including duplicates.
  const stack: Placement[] = [];
  let page = 0;
  for (const card of b.cards) {
    if (b.mode !== "balance" || card.position === null) continue;
    const mid = center + card.position * radius,
      cw = b.midpoint !== undefined && !card.text.trim() ? 52 : 220,
      x = mid - cw / 2;
    const area = baseline - 86 - Math.abs(slope) * center;
    for (const { lines, ch } of fragments(card, cw, area)) {
      const start = Math.min(beam(x), beam(x + cw)) - 12 - ch;
      let y = start;
      for (const other of stack)
        if (x < other.x + other.w + 8 && x + cw + 8 > other.x)
          y = Math.min(y, other.y - 8 - ch);
      if (y < 68 && stack.length) {
        page++;
        stack.length = 0;
        y = start;
      }
      const box = { x, y, w: cw, h: ch, card, lines, page, zone: "beam" };
      places.push(box);
      stack.push(box);
    }
  }
  pageCount.set("beam", page + 1);
  for (const zone of zones) {
    const list = b.cards.filter((c) =>
      b.mode === "sort"
        ? (c.category ?? tray) === zone.id
        : c.position === null,
    );
    const width = zone.w - 16,
      cols = Math.max(1, Math.floor(width / 228)),
      cw = (width - 8 * (cols - 1)) / cols;
    const top = zone.y + 52;
    const floors = Array(cols).fill(top) as number[];
    let page = 0;
    for (const card of list) {
      for (const { lines, ch } of fragments(card, cw, zone.h - 62)) {
        if (places.at(-1)?.card === card) {
          page++;
          floors.fill(top);
        }
        const col = floors.indexOf(Math.min(...floors));
        if (floors[col] + ch > zone.y + zone.h - 6) {
          page++;
          floors.fill(top);
        }
        places.push({
          x: zone.x + 8 + col * (cw + 8),
          y: floors[col],
          w: cw,
          h: ch,
          card,
          lines,
          page,
          zone: zone.id,
        });
        floors[col] += ch + 8;
      }
    }
    pageCount.set(zone.id, page + 1);
  }
  return {
    zones,
    places,
    pageCount,
    center,
    radius,
    beam,
    baseline,
    main,
    slope,
  };
}
export function workshopSize(w: number, h: number, b: Workshop) {
  const k = Math.min(w / 1220, h / 670);
  const width = Math.min(w / k, 12200),
    height = Math.min(h / k, 6700);
  return {
    k,
    w: width,
    h: height,
    big: b.mode === "balance" || b.mode === "sort",
  };
}
export function dropCards(
  b: Workshop,
  ids: string[],
  x: number,
  y: number,
  layout: ReturnType<typeof workshopLayout>,
  anchor = ids[0],
) {
  const zone = layout.zones.find(
    (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h,
  );
  if (!zone && (b.mode !== "balance" || x > layout.main)) return;
  const selected = new Set(ids);
  const parts = b.cards.filter((c) => selected.has(c.id));
  const destination = balancePosition(x, layout.center, layout.radius);
  const from = parts.find((c) => c.id === anchor)?.position;
  let min = 0,
    max = 0;
  if (from != null)
    for (const card of parts) {
      const rel = (card.position ?? from) - from;
      min = Math.min(min, rel);
      max = Math.max(max, rel);
    }
  // Clamp the whole selection together, even when only one card reaches the edge.
  const target = Math.max(-1 - min, Math.min(1 - max, destination));
  for (const c of parts) {
    if (b.mode === "balance")
      c.position = zone
        ? null
        : Math.max(
            -1,
            Math.min(
              1,
              target +
                (c.position == null || from == null ? 0 : c.position - from),
            ),
          );
    else if (zone?.id === tray) delete c.category;
    else c.category = zone?.id;
  }
}

export function drawBoard(
  g: CanvasRenderingContext2D,
  b: Workshop,
  width: number,
  height: number,
) {
  const { w, h, k, big } = workshopSize(width, height, b);
  g.save();
  g.fillStyle = "#fafbf8";
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#23372f";
  if (!big) {
    g.font = "bold 20px sans-serif";
    g.fillText(b.title, 8, 26, width - 10);
    g.font = "18px sans-serif";
    for (const [i, v] of b.legend.entries()) {
      if (51 + 26 * i >= height) break;
      g.fillStyle = v.color;
      g.fillRect(10, 38 + 26 * i, 15, 15);
      g.fillStyle = "#23372f";
      g.fillText(v.name, 34, 52 + 26 * i, width - 42);
    }
    g.restore();
    return;
  }
  g.scale(k, k);
  const { zones, places, main, center, beam, baseline } = workshopLayout(
    b,
    w,
    h,
  );
  g.font = "bold 28px sans-serif";
  g.textAlign = "center";
  g.fillText(b.title, center, 40, main);
  if (b.mode === "balance") {
    g.strokeStyle = "#285641";
    g.lineWidth = 10;
    g.beginPath();
    const start = b.midpoint === undefined ? 20 : 126;
    g.moveTo(start, beam(start));
    g.lineTo(main - start, beam(main - start));
    g.stroke();
    if (b.midpoint !== undefined)
      g.fillText(b.midpoint, center, h - 22, center * 0.54);
    else {
      g.beginPath();
      g.moveTo(center, baseline);
      g.lineTo(center - 30, baseline + 70);
      g.lineTo(center + 30, baseline + 70);
      g.fill();
    }
    b.sides.forEach((s, i) =>
      g.fillText(
        s,
        center * (b.midpoint !== undefined ? i * 1.32 + 0.34 : i + 0.5),
        h - 22,
        center * (b.midpoint !== undefined ? 0.61 : 1) - 40,
      ),
    );
  }
  g.lineWidth = 2;
  g.font = "bold 20px sans-serif";
  if (b.arrangement === "venn") {
    const { left, right } = vennShapes(main, h);
    [left, right].forEach((shape, i) => {
      g.fillStyle = g.strokeStyle = b.categories[i * 2].color;
      g.beginPath();
      g.roundRect(shape.x, shape.y, shape.w, shape.h, shape.rx);
      g.globalAlpha = b.alpha ?? 0.19;
      g.fill();
      g.globalAlpha = 1;
      g.stroke();
    });
  }
  for (const [i, z] of zones.entries()) {
    if (i && b.arrangement === "swot") {
      g.fillStyle = z.color + "22";
      g.fillRect(z.x, z.y, z.w, z.h);
      g.fillStyle = "#23372f";
      if (i <= 2) g.fillText(b.swot!.axes[i + 1], z.x + z.w / 2, z.y - 13, z.w);
      if (i % 2) {
        g.fillText(b.swot!.axes[(i - 1) / 2], 54, z.y + z.h / 2, 98);
      }
    }
    g.fillStyle = "#23372f";
    g.strokeStyle = z.color;
    if (!i || b.arrangement !== "venn") g.strokeRect(z.x, z.y, z.w, z.h);
    g.fillText(z.name, z.x + z.w / 2, z.y + 34, z.w - 12);
  }
  for (const { card, x, y, w: width, h: height, page, lines } of places) {
    if (page) continue;
    if (b.midpoint !== undefined && !card.text.trim()) {
      g.beginPath();
      g.arc(x + width / 2, y + height / 2, 20, 0, Math.PI * 2);
      g.fillStyle = card.color;
      g.fill();
      continue;
    }
    g.fillStyle = card.color + "19";
    g.fillRect(x, y, width, height);
    g.fillStyle = card.color;
    g.fillRect(x, y, 6, height);
    const {
      color,
      size = 21,
      bold,
      italic,
      font = fonts[0],
      align = "left",
    } = card.style;
    g.fillStyle = color ?? "#23372f";
    g.font =
      (italic ? "italic " : "") +
      (bold ? "bold " : "") +
      size +
      "px " +
      JSON.stringify(font);
    g.textAlign = align;
    lines.forEach((s, i) => {
      const t = 10 + size + i * size * 1.23;
      if (t <= height)
        g.fillText(
          s,
          x +
            (align === "center"
              ? width / 2
              : align === "left"
                ? 14
                : width - 8),
          y + t,
          width - 24,
        );
    });
  }
  g.restore();
}

export function positionLine(): Workshop {
  return { ...workshop("balance"), sides: ["Links", "Rechts"], midpoint: "" };
}
export function zoneName(b: Workshop, index: number) {
  const name = b.categories[index].name;
  return b.arrangement === "swot" && b.swot?.english && name
    ? name + " · " + b.swot.terms[index]
    : name;
}
export function vennShapes(main: number, h: number) {
  const span = (main - 32) / 3;
  const left = { x: 16, y: 70, w: 2 * span, h: h - 108, rx: 70 };
  return {
    left,
    right: { ...left, x: 16 + span },
    overlap: { ...left, x: 16 + span, w: span },
  };
}
export const templates = {
  "SWOT-Analyse": ["Stärken", "Schwächen", "Chancen", "Risiken"],
  "Venn-Diagramm": ["Nur links", "Gemeinsam", "Nur rechts"],
  "Meinung, Tatsache und Bewertung": ["Meinung", "Tatsache", "Bewertung"],
  "Ursachen und Folgen": ["Ursachen", "Folgen"],
  "Chancen und Risiken": ["Chancen", "Risiken"],
  Nachhaltigkeit: ["Ökologie", "Ökonomie", "Soziales"],
  "Gemeinsamkeiten und Unterschiede": ["Gemeinsamkeiten", "Unterschiede"],
  "Reflexion des eigenen Vorgehens": [
    "Unser Vorgehen",
    "Was half uns?",
    "Nächster Versuch",
  ],
  "Vorstellungen und Erkenntnisse": [
    "Vorherige Vorstellungen",
    "Neue Erkenntnisse",
  ],
  Placemat: ["1", "2", "3", "4", "Gemeinsames Ergebnis"],
  Außenseiter: ["Gehört zusammen", "Passt nicht dazu", "Begründung"],
};
export function categories(
  b: Workshop,
  groups: KeyEntry[],
  arrangement = b.arrangement,
): Workshop {
  const ids = new Set(groups.map((g) => g.id));
  if (
    (arrangement === "swot" && groups.length !== 4) ||
    (arrangement === "venn" && groups.length !== 3)
  )
    arrangement = "grid";
  return {
    ...b,
    categories: groups,
    swot: arrangement === "swot" ? b.swot : undefined,
    alpha: arrangement === "venn" ? b.alpha : undefined,
    arrangement:
      arrangement === "placemat" && groups.length !== 5 ? "grid" : arrangement,
    cards: b.cards.map((c) =>
      c.category && !ids.has(c.category) ? { ...c, category: undefined } : c,
    ),
  };
}
export function template(b: Workshop, title: keyof typeof templates): Workshop {
  const names = templates[title];
  if (title === "SWOT-Analyse")
    return categories(
      {
        ...b,
        title,
        swot: {
          axes: ["Intern", "Extern", "Förderlich", "Hinderlich"],
          terms: ["Strengths", "Weaknesses", "Opportunities", "Threats"],
          english: false,
        },
      },
      names.map((s, i) =>
        entry(s, ["#278354", "#bc4645", "#3468b1", "#ae7719"][i]),
      ),
      "swot",
    );
  if (title === "Venn-Diagramm")
    return categories(
      { ...b, title, alpha: 0.19 },
      names.map((s, i) => entry(s, ["#2776b2", "#696597", "#bd8125"][i])),
      "venn",
    );
  return categories(
    { ...b, title },
    names.map((s, i) => entry(s, cardColors[i % cardColors.length])),
    title === "Placemat" ? "placemat" : "columns",
  );
}
export function batches(b: Workshop) {
  const size = { columns: 4, rows: 3, grid: 9, placemat: 5, swot: 4, venn: 3 }[
    b.arrangement
  ];
  return { size, count: Math.max(1, Math.ceil(b.categories.length / size)) };
}

// A compact projection of the same horizontal coordinates. Place labels in
// non-intersecting rows. Only the vertical separation varies with density.
export function positionMap(b: Workshop) {
  const offset = b.midpoint !== undefined ? 0 : inclination(b.cards) * 43,
    base = 445;
  const columns = new Map<number, number>();
  const assigned = b.cards.filter((c) => c.position !== null);
  const width = assigned.length >= 100 ? 54 : 40,
    span = width + 4;
  const slots = assigned.map((card) => {
    const x = 380 + card.position! * 285,
      col = Math.floor(x / span);
    const level =
      1 +
      Math.max(
        columns.get(col - 1) ?? 0,
        columns.get(col) ?? 0,
        columns.get(col + 1) ?? 0,
      );
    columns.set(col, level);
    return { x, level, card };
  });
  const step = Math.min(36, 360 / Math.max(1, ...columns.values()));
  // At high densities the slope across the width of one marker can
  // exceed the gap to the next one. Limit just the marker offset, not the
  // beam or the underlying position. Keep the lowermost marker above it.
  const projected =
    Math.sign(offset) * Math.min(Math.abs(offset), (0.1 * step * 350) / width);
  const ceiling = base - Math.abs(offset - projected);
  return {
    base,
    offset,
    points: slots.map(({ card, x, level }) => ({
      card,
      x,
      y: ceiling + (projected * (x - 380)) / 350 - 10 - (level - 0.5) * step,
      width,
      height: step * 0.88,
    })),
  };
}
