import { LayoutGrid, Undo2, Maximize2 } from "lucide-react";
import { useState } from "react";
import { positionMap, tray, type Workshop, type Card } from "./workshop";

export function OverviewButton({
  active,
  toggle,
}: {
  active: boolean;
  toggle: () => void;
}) {
  const label = active ? "Zur Detailansicht" : "Gesamtübersicht";
  return (
    <button
      className="overview-button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={toggle}
    >
      {active ? <Undo2 /> : <LayoutGrid />}
    </button>
  );
}

export function Overview({
  board,
  detail,
  edit,
}: {
  board: Workshop;
  detail: () => void;
  edit: (c: Card, at: HTMLElement) => void;
}) {
  const [zone, zoom] = useState<string>();
  const [highlight, focus] = useState("");
  const cards = board.cards;
  const groups = new Map(
    [...board.categories, { id: tray, name: "Ablage", color: "#637568" }].map(
      (g) => [g.id, { ...g, cards: [] as Card[] }],
    ),
  );
  if (board.mode === "sort")
    for (const c of cards) groups.get(c.category ?? tray)?.cards.push(c);
  const row = (c: Card, i: number) => (
    <button
      key={c.id}
      data-summary-card={c.id}
      data-focus={highlight === c.id || undefined}
      style={{ borderLeftColor: c.color }}
      onPointerEnter={() => focus(c.id)}
      onClick={(e) => edit(c, e.currentTarget)}
    >
      <b>{i + 1}</b>
      {c.text || (board.midpoint !== undefined ? "Punkt" : "Karte")}
    </button>
  );
  return (
    <div
      className="board-overview"
      onPointerDown={(e) => e.stopPropagation()}
      data-overview={board.mode}
    >
      <div className="overview-title">
        <strong>{board.title}</strong>
        <button onClick={detail}>
          <Undo2 /> Detailansicht
        </button>
      </div>
      {board.mode === "sort" ? (
        <div className="zone-overview" data-enlarged={!!zone}>
          {[...groups.values()]
            .filter((g) => !zone || g.id === zone)
            .map((g) => (
              <section key={g.id} style={{ borderColor: g.color }}>
                <button
                  onClick={() => zoom(zone ? undefined : g.id)}
                  title={zone ? "Alle Bereiche" : g.name + " vergrößern"}
                >
                  <Maximize2 />
                  {g.name} <b>{g.cards.length}</b>
                </button>
                <div>{g.cards.map(row)}</div>
              </section>
            ))}
        </div>
      ) : (
        <BalanceMap
          board={board}
          row={row}
          highlight={highlight}
          focus={focus}
        />
      )}
    </div>
  );
}
function BalanceMap({
  board,
  row,
  highlight,
  focus,
}: {
  board: Workshop;
  row: (c: Card, i: number) => React.ReactNode;
  highlight: string;
  focus: (id: string) => void;
}) {
  const { points, offset, base } = positionMap(board);
  const loose = board.cards.filter((c) => c.position === null);
  return (
    <div className="balance-map">
      <div>
        <div className="map-counter">
          {points.length} zugeordnet · {loose.length} in der Ablage
        </div>
        <svg viewBox="0 0 760 540" width="100%" height="100%">
          <line
            x1="380"
            x2="380"
            y1="25"
            y2={base}
            stroke="#b3c3b9"
            strokeDasharray="5 6"
          />
          {board.midpoint === undefined && (
            <path
              d={"M 352 " + (base + 41) + " L 380 " + base + " l 28 41 Z"}
              fill="#adc6b9"
            />
          )}
          <path
            d={
              board.midpoint !== undefined
                ? "M95 " + base + " H665"
                : "M30 " + (base - offset) + " L730 " + (base + offset)
            }
            stroke="#254b3b"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {points.map(({ card, x, y, width, height }, i) => (
            <g
              key={card.id}
              data-map-point={card.id}
              transform={"translate(" + x + " " + y + ")"}
              onClick={(e) => {
                focus(card.id);
                const rows = e.currentTarget
                  .closest(".balance-map")
                  ?.querySelectorAll<HTMLButtonElement>("[data-summary-card]");
                rows?.[i]?.scrollIntoView({ block: "nearest" });
              }}
            >
              <rect
                x={-width / 2}
                y={-height / 2}
                width={width}
                height={height}
                rx={Math.min(6, height * 0.24)}
                fill={card.color}
              />
              {height >= 15 && (
                <text
                  textAnchor="middle"
                  y={5}
                  fontSize={Math.min(17, height * 0.8)}
                  fill="white"
                >
                  {i + 1}
                </text>
              )}
              {highlight === card.id && (
                <rect
                  x={-width / 2 - 2}
                  y={-height / 2 - 2}
                  width={width + 4}
                  height={height + 4}
                  fill="none"
                  stroke="#131d21"
                  strokeWidth={3}
                  rx="6"
                />
              )}
            </g>
          ))}
        </svg>
        <div className="map-sides">
          {(board.midpoint !== undefined
            ? [board.sides[0], board.midpoint, board.sides[1]]
            : board.sides
          ).map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
      </div>
      <aside>
        {points.map(({ card }, i) => row(card, i))}
        {loose.length > 0 && <strong>Ablage</strong>}
        {loose.map(row)}
      </aside>
    </div>
  );
}
