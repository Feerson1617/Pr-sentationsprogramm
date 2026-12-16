import { EyeOff } from "lucide-react";
import { PartEyes } from "./PartEyes";
import { visibleBoard, partKey } from "./cover";
import { Overview, OverviewButton } from "./Overview";
import { printViews } from "./method-print";
import "./methods.css";
import {
  useEffect,
  useState,
  useRef,
  useMemo,
  type PointerEvent as Pointer,
} from "react";
import { Plus, ListFilter, CheckCheck, Layers, Check } from "lucide-react";
import { Floating, type Anchor } from "./Floating";
import type { Item } from "./model";
import { fonts } from "./fonts";
import { labelStyle } from "./label-style";
import { CardTools, Legend, Pages, SortTools } from "./MethodUI";
import {
  batches,
  workshopLayout,
  vennShapes,
  workshopSize,
  newCard,
  newId,
  dropCards,
  type Workshop,
  type Placement,
} from "./workshop";

type Props = {
  shown?: ReadonlySet<string>;
  reveal?: (id: string) => void;
  it: Item;
  save?: (b: Workshop) => void;
  printPage?: number;
};
type Drag = {
  pointer: number;
  start: DOMPoint;
  mid: number;
  box: Placement;
  ids: string[];
  moved: boolean;
  multi: boolean;
};
function box(b: { x: number; y: number; w: number; h: number }) {
  return { left: b.x, top: b.y, width: b.w, height: b.h };
}
export function CardBoard({ it, save, printPage, shown, reveal }: Props) {
  const original = it.workshop!;
  const [overview, showAll] = useState(false);
  const printed = printViews.get(original);
  printPage ??= printed?.page;
  const [preview, setPreview] = useState<Workshop>();
  const b = preview ?? original;
  const view = useMemo(() => visibleBoard(it.id, b, shown), [it.id, b, shown]);
  const closed = new Set(
    view.categories
      .filter(
        (z) => z.cover && shown && !shown.has(partKey(it.id, "category", z.id)),
      )
      .map((z) => z.id),
  );
  const masked = shown
    ? b.cards
        .filter(
          (c) =>
            c.cover &&
            !shown.has(partKey(it.id, "card", c.id)) &&
            (!c.category || !closed.has(c.category)),
        )
        .map((c) => partKey(it.id, "card", c.id))
    : [];
  const [indices, pageTo] = useState<Record<string, number>>({});
  const [selection, select] = useState<string[]>([]),
    [multiple, multi] = useState(false);
  const [popup, open] = useState<{
    kind: "card" | "key" | "sort";
    anchor: Anchor;
  }>();
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<Drag | null>(null);
  const { w, h, k } = workshopSize(it.w, it.h, b);
  const [section, go] = useState(0),
    part = batches(b),
    batch = printed?.batch ?? Math.min(section, part.count - 1);
  // The initial paint can precede the local font load. Reflow after it
  // finishes, without touching saved positions or recording an edit.
  const [fontRevision, remeasure] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) remeasure((n) => n + 1);
    };
    document.fonts.addEventListener("loadingdone", refresh);
    void document.fonts.ready.then(refresh);
    return () => {
      active = false;
      document.fonts.removeEventListener("loadingdone", refresh);
    };
  }, []);
  const layout = useMemo(
    () => workshopLayout(view, w, h, batch),
    [view, w, h, batch, fontRevision],
  );
  const { beam, main, center, pageCount, places, zones } = layout;
  const active = view.cards.filter((c) => selection.includes(c.id)),
    lead = active[0];
  function page(zone: string) {
    const tracking = preview
      ? drag.current?.box.card.id
      : popup?.kind === "card"
        ? lead?.id
        : undefined;
    const target =
      tracking && places.find((p) => p.card.id === tracking && p.zone === zone);
    return printPage !== undefined
      ? Math.min(printPage, (pageCount.get(zone) ?? 1) - 1)
      : target
        ? target.page
        : Math.min(indices[zone] ?? 0, (pageCount.get(zone) ?? 1) - 1);
  }
  function follow(next: Workshop, id: string) {
    const dest = next.cards.find((c) => c.id === id)?.category;
    const target = dest
      ? Math.max(
          0,
          Math.floor(
            next.categories.findIndex((z) => z.id === dest) / part.size,
          ),
        )
      : batch;
    go(target);
    const p = workshopLayout(
      visibleBoard(it.id, next, shown),
      w,
      h,
      target,
    ).places.find((v) => v.card.id === id);
    if (p) pageTo((old) => ({ ...old, [p.zone]: p.page }));
  }
  function add(anchor: Anchor) {
    if (!save) return;
    showAll(false);
    const c = { ...newCard(), ...original.preset },
      next = { ...original, cards: [...original.cards, c] };
    save(next);
    select([c.id]);
    multi(false);
    follow(next, c.id);
    open({ kind: "card", anchor });
  }
  function close() {
    open(undefined);
    if (!multiple) select([]);
  }
  useEffect(() => {
    function cancel() {
      drag.current = null;
      setPreview(undefined);
    }
    window.addEventListener("blur", cancel);
    const request = (e: Event) => {
      if ((e as CustomEvent).detail === it.id && svg.current) {
        const r = svg.current.getBoundingClientRect();
        add({ x: r.right - 340, y: r.top + 50 });
      }
    };
    window.addEventListener("folio-add-card", request);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("folio-add-card", request);
    };
  });
  const point = (e: Pointer) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
  function down(e: Pointer, p: Placement) {
    if (!save || e.button !== 0 || !e.isPrimary || drag.current) return;
    e.stopPropagation();
    e.preventDefault();
    const id = p.card.id,
      group = multiple || e.shiftKey || e.metaKey || e.ctrlKey;
    const ids = selection.includes(id)
      ? selection
      : group
        ? [...selection, id]
        : [id];
    drag.current = {
      pointer: e.pointerId,
      start: point(e),
      mid: p.x + p.w / 2,
      ids,
      box: p,
      moved: false,
      multi: group,
    };
    e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
  }
  function move(e: Pointer, finish = false) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !save) return;
    e.stopPropagation();
    const v = point(e),
      dx = v.x - d.start.x,
      dy = v.y - d.start.y;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    const id = d.box.card.id;
    if (!d.moved) {
      if (!finish) return;
      drag.current = null;
      if (d.multi) {
        multi(true);
        select(
          selection.includes(id) ? selection.filter((k) => k !== id) : d.ids,
        );
      } else {
        select([id]);
        open({ kind: "card", anchor: { x: e.clientX, y: e.clientY + 12 } });
      }
      return;
    }
    const next = {
      ...original,
      cards: original.cards.map((c) => (d.ids.includes(c.id) ? { ...c } : c)),
    };
    dropCards(
      next,
      d.ids.filter((id) => view.cards.some((c) => c.id === id)),
      b.mode === "sort" ? v.x : d.mid + dx,
      v.y,
      closed.size
        ? { ...layout, zones: zones.filter((z) => !closed.has(z.id)) }
        : layout,
      id,
    );
    if (!finish) {
      setPreview(next);
      return;
    }
    drag.current = null;
    setPreview(undefined);
    follow(next, id);
    if (
      next.cards.some(
        (c, i) =>
          c.position !== original.cards[i].position ||
          c.category !== original.cards[i].category,
      )
    )
      save(next);
  }
  function cancel(e: Pointer) {
    if (drag.current?.pointer === e.pointerId) {
      drag.current = null;
      setPreview(undefined);
    }
  }
  function pager(zone: string, label: string) {
    const n = pageCount.get(zone) ?? 1;
    return save ? (
      <Pages
        label={label}
        page={page(zone)}
        count={n}
        change={(i) => pageTo({ ...indices, [zone]: i })}
      />
    ) : n > 1 ? (
      <small>
        {page(zone) + 1}/{n}
      </small>
    ) : null;
  }
  function label(value: string, title: string, change: (text: string) => void) {
    return save ? (
      <input
        onPointerDown={(e) => e.stopPropagation()}
        aria-label={title}
        value={value}
        placeholder={title}
        maxLength={180}
        onChange={(e) => change(e.target.value)}
      />
    ) : (
      <span>{value}</span>
    );
  }
  const position = b.midpoint !== undefined;
  const venn = b.arrangement === "venn" ? vennShapes(main, h) : null;
  const balance = b.mode === "balance";
  const count = view.cards.filter((c) => c.position !== null).length;
  return (
    <div
      className="card-board"
      data-workshop={b.mode}
      data-layout={position ? "position" : b.arrangement}
      style={{ width: w, height: h, transform: "scale(" + k + ")" }}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerMove={(e) => move(e)}
      onPointerUp={(e) => move(e, true)}
      onLostPointerCapture={cancel}
      onPointerCancel={cancel}
    >
      <svg
        ref={svg}
        width={w}
        height={h}
        viewBox={"0 0 " + w + " " + h}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          width: w,
          height: h,
        }}
      >
        {venn &&
          [venn.left, venn.right].map((area, i) => (
            <rect
              key={i}
              data-set={i}
              x={area.x}
              y={area.y}
              width={area.w}
              height={area.h}
              rx={area.rx}
              fill={view.categories[i * 2].color}
              stroke={view.categories[i * 2].color}
              fillOpacity={b.alpha ?? 0.19}
              strokeWidth={4}
            />
          ))}
        {balance && (
          <g>
            <path
              d={"M " + center + " 79 V " + (layout.baseline - 20)}
              stroke="#abc1b4"
              strokeDasharray="4 9"
            />
            {!position && (
              <path
                d={"M " + center + " " + layout.baseline + " l -32 73 h64 Z"}
                fill="#c6d9cd"
                stroke="#48735e"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            )}
            {position &&
              [-1, 0, 1].map((n) => (
                <path
                  key={n}
                  d={
                    "M " +
                    (center + n * layout.radius) +
                    " " +
                    (layout.baseline - 11) +
                    " v22"
                  }
                  stroke="#285641"
                  strokeWidth={5}
                />
              ))}
            <line
              data-beam=""
              x1={position ? center - layout.radius : 20}
              y1={beam(20)}
              x2={position ? center + layout.radius : main - 20}
              y2={beam(main - 20)}
              stroke="#285641"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <circle
              cx={center}
              cy={layout.baseline}
              r={10}
              strokeWidth={4}
              stroke="#285641"
              fill="#fafaf6"
            />
          </g>
        )}
      </svg>
      <div className="workshop-title">
        {save ? (
          <textarea
            aria-label="Leitfrage"
            placeholder="Leitfrage"
            maxLength={180}
            rows={1}
            value={b.title}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => save({ ...b, title: e.target.value })}
          />
        ) : (
          <span>{b.title}</span>
        )}
      </div>
      {!balance && (
        <div className="balance-pages">
          {save ? (
            <Pages page={batch} count={part.count} change={go} label="Felder" />
          ) : null}
        </div>
      )}
      {balance && (
        <>
          {b.sides.map((text, i) => (
            <div
              className="balance-side"
              key={i}
              style={
                position
                  ? { left: i ? (2 * main) / 3 : 5, width: main / 3 - 10 }
                  : { left: i ? center + 60 : 18, width: center - 78 }
              }
            >
              {label(text, i ? "Rechte Seite" : "Linke Seite", (v) =>
                save?.({ ...b, sides: i ? [b.sides[0], v] : [v, b.sides[1]] }),
              )}
            </div>
          ))}
          {position && (
            <div
              className="balance-side"
              style={{ left: main / 3, width: main / 3 }}
            >
              {label(b.midpoint!, "Mitte (optional)", (midpoint) =>
                save?.({ ...b, midpoint }),
              )}
            </div>
          )}
          <div className="balance-pages">{pager("beam", "Stapel")}</div>
          {!count && save && (
            <span className="beam-hint" style={{ width: main }}>
              {position
                ? "Linie antippen oder Namenskarte aus der Ablage ziehen"
                : "Argumente aus der Ablage auf die Wippe ziehen"}
            </span>
          )}
        </>
      )}
      {position && save && (
        <button
          className="position-tap"
          title="Punkt auf der Linie setzen"
          style={{
            left: layout.center - layout.radius - 22,
            top: layout.baseline - 14,
            width: 2 * layout.radius + 44,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              svg.current!.getScreenCTM()!.inverse(),
            );
            const c = {
              ...newCard(),
              ...b.preset,
              position: e.detail
                ? Math.max(-1, Math.min(1, (pt.x - center) / layout.radius))
                : 0,
            };
            const next = { ...b, cards: [...b.cards, c] };
            save(next);
            follow(next, c.id);
          }}
        />
      )}
      {b.swot &&
        b.swot.axes.map((name, i) => {
          const z = zones[i < 2 ? i * 2 + 1 : i - 1];
          const width = i < 2 ? 103 : z.w;
          return (
            <div
              key={i}
              className="swot-label"
              style={{
                width,
                left: i < 2 ? 3 : z.x,
                top: i < 2 ? z.y + z.h / 2 - 23 : z.y - 48,
                fontSize: i < 2 ? 21 : 23,
              }}
            >
              {label(
                name,
                [
                  "Obere Zeile",
                  "Untere Zeile",
                  "Linke Spalte",
                  "Rechte Spalte",
                ][i],
                (text) =>
                  save?.({
                    ...b,
                    swot: {
                      ...b.swot!,
                      axes: b.swot!.axes.map((a, j) => (j === i ? text : a)),
                    },
                  }),
              )}
            </div>
          );
        })}
      {zones.map((z) => (
        <div
          key={z.id}
          className="sort-zone"
          data-zone={z.id}
          style={{
            ...box(z),
            borderColor: z.color,
            background: z.color + (b.swot && z.id !== "tray" ? "22" : "0d"),
            ...(venn && z.id !== "tray"
              ? {
                  background: "transparent",
                  borderColor: "transparent",
                  color: z.color,
                }
              : {}),
          }}
        >
          {!shown && save && b.categories.find((g) => g.id === z.id)?.cover && (
            <EyeOff className="part-mark" />
          )}
          {closed.has(z.id) && (
            <PartEyes
              label="Kategorie"
              ids={[partKey(it.id, "category", z.id)]}
              reveal={reveal}
            />
          )}
          <div className="zone-head">
            <strong
              title={z.name}
              onPointerDown={(e) => {
                if (!balance && save) e.stopPropagation();
              }}
              onClick={(e) => {
                if (!balance && save && !closed.size && z.id !== "tray")
                  open({
                    kind: "sort",
                    anchor: { x: e.clientX, y: e.clientY },
                  });
              }}
            >
              {z.name}
            </strong>
            {pager(z.id, z.name)}
          </div>
        </div>
      ))}
      {places
        .filter((p) => p.page === page(p.zone))
        .map((p) => {
          const c = p.card;
          return (
            <div
              key={c.id}
              data-card={c.id}
              data-position={c.position ?? "free"}
              className="work-card"
              data-dot={(position && !c.text.trim()) || undefined}
              data-active={
                selection.includes(c.id) ||
                drag.current?.ids.includes(c.id) ||
                undefined
              }
              onPointerDown={(e) => down(e, p)}
              style={{
                ...box(p),
                ...{ "--dot-color": c.color },
                ...labelStyle(c.style),
                fontSize: c.style.size ?? 21,
                textAlign: c.style.align,
                fontFamily: c.style.font ?? fonts[0],
                borderColor: c.color,
                background:
                  "linear-gradient(" + c.color + "12," + c.color + "12),white",
              }}
            >
              {!shown && save && c.cover && <EyeOff className="part-mark" />}
              {p.lines.join("\n") ||
                (save && !position ? (balance ? "Argument" : "Aussage") : "")}
            </div>
          );
        })}
      {save && (
        <div
          className="method-strip workshop-actions"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {!overview && (view.cards.length > 1 || part.count > 1) && (
            <OverviewButton active={false} toggle={() => showAll(true)} />
          )}
          <button
            title="Mehrere Karten auswählen"
            aria-pressed={multiple}
            onClick={() => {
              multi(!multiple);
              select([]);
            }}
          >
            <CheckCheck />
          </button>
          {multiple && active.length > 0 && (
            <button
              onClick={(e) => open({ kind: "card", anchor: e.currentTarget })}
            >
              {active.length} bearbeiten
            </button>
          )}
          <button
            title="Farblegende bearbeiten"
            onClick={(e) => open({ kind: "key", anchor: e.currentTarget })}
          >
            <ListFilter /> Legende
            <span className="key-dots">
              {b.legend.slice(0, 4).map((e) => (
                <i key={e.id} title={e.name} style={{ background: e.color }} />
              ))}
            </span>
          </button>
          {!balance && !closed.size && (
            <button
              title="Sortierboard einrichten"
              onClick={(e) => open({ kind: "sort", anchor: e.currentTarget })}
            >
              <Layers /> Felder
            </button>
          )}
          <button
            className="add-work-card"
            onClick={(e) => add(e.currentTarget)}
          >
            <Plus />
            {position ? "Name" : balance ? "Argument" : "Karte"}
          </button>
        </div>
      )}
      {!save && (
        <div className="key-inline">
          {b.legend.map((e) => (
            <span key={e.id}>
              <i style={{ background: e.color }} />
              {e.name}
            </span>
          ))}
        </div>
      )}
      {!overview && <PartEyes label="Karte" ids={masked} reveal={reveal} />}
      {save && overview && (
        <Overview
          board={{
            ...view,
            categories: view.categories.filter((z) => !closed.has(z.id)),
          }}
          detail={() => showAll(false)}
          edit={(card, at) => {
            const rect = at.getBoundingClientRect();
            follow(b, card.id);
            select([card.id]);
            multi(false);
            showAll(false);
            open({ kind: "card", anchor: { x: rect.left, y: rect.top } });
          }}
        />
      )}
      {save && popup && (
        <Floating
          anchor={popup.anchor}
          close={close}
          className="method-popup"
          label="Karten bearbeiten"
        >
          {popup.kind === "sort" && !closed.size && (
            <SortTools
              b={b}
              save={(next) => {
                save(next);
                if (next.title !== b.title) go(0);
              }}
            />
          )}
          {popup.kind === "card" && !balance && lead && (
            <select
              aria-label="Zuordnung"
              value={lead.category ?? ""}
              onChange={(e) => {
                const next = {
                  ...b,
                  cards: b.cards.map((c) =>
                    active.some((a) => a.id === c.id)
                      ? { ...c, category: e.target.value || undefined }
                      : c,
                  ),
                };
                save(next);
                follow(next, lead.id);
              }}
            >
              <option value="">Ablage</option>
              {b.categories
                .filter((z) => !closed.has(z.id))
                .map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
            </select>
          )}
          {popup.kind === "key" && (
            <Legend
              entries={b.legend}
              change={(legend) => save({ ...b, legend })}
            />
          )}
          {popup.kind === "card" && lead && (
            <CardTools
              card={lead}
              colors={b.legend.map((e) => e.color)}
              count={active.length}
              change={(patch) => {
                const next = {
                  ...b,
                  cards: b.cards.map((c) =>
                    active.some((a) => a.id === c.id)
                      ? {
                          ...c,
                          ...patch,
                          style: { ...c.style, ...patch.style },
                        }
                      : c,
                  ),
                };
                save(next);
                follow(next, lead.id);
              }}
              remove={() => {
                save({
                  ...b,
                  cards: b.cards.filter(
                    (c) => !active.some((a) => a.id === c.id),
                  ),
                });
                close();
                select([]);
              }}
              duplicate={() => {
                const added = active.map((c) => ({ ...c, id: newId() })),
                  next = { ...b, cards: [...b.cards, ...added] };
                save(next);
                close();
                follow(next, added[0].id);
              }}
            />
          )}
          <button className="method-ok" onClick={close}>
            <Check size={18} /> Fertig
          </button>
        </Floating>
      )}
    </div>
  );
}
