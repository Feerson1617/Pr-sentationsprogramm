import { Fragment } from "react";
import {
  numberValue,
  chartNames,
  chartColor,
  axisScale,
  formatNumber,
} from "./chart";
import type { Item } from "./model";
const short = (s: string, n: number) =>
  s.length <= n ? s : s.slice(0, Math.max(1, n - 1)) + "…";
export function ChartArt({ it, palette }: { it: Item; palette?: string[] }) {
  const c = it.chart!,
    w = Math.max(220, it.w),
    h = Math.max(160, it.h),
    f = Math.max(11, Math.min(23, w / 33, h / 18)),
    line = c.type === "line",
    scatter = c.type === "scatter",
    bar = c.type === "bar",
    numeric = scatter || (line && c.numeric);
  const [head, ...rows] = c.data,
    series = head.slice(1).map((v, i) => v || "Reihe " + (i + 1)),
    legend = c.legend ?? series.length > 1;
  const xLabel = c.xLabel ?? head[0],
    yLabel =
      c.yLabel ??
      (series.length === 1
        ? head[1]
        : head[1]?.match(/\(([^()]*)\)\s*$/)?.[1] &&
            head
              .slice(1)
              .every((s) => s.endsWith(head[1].slice(head[1].lastIndexOf("("))))
          ? head[1].slice(head[1].lastIndexOf("(") + 1, -1)
          : "");
  const legendCols = Math.max(1, Math.floor(w / (f * 9))),
    shown = legend ? Math.min(series.length, legendCols * 2) : 0,
    nLegend = Math.ceil(shown / legendCols);
  const left = bar
      ? Math.min(
          w * 0.35,
          Math.max(
            60,
            Math.min(16, Math.max(...rows.map((r) => r[0].length), 0)) *
              f *
              0.58 +
              12,
          ) + (xLabel ? f : 0),
        )
      : f * 5.2 + (yLabel ? f : 0),
    right = w - f * 1.6;
  const top = f * (c.title ? 2.45 : 1.15),
    bottom = h - f * (2 + Number(!!(bar ? yLabel : xLabel)) + nLegend * 1.2);
  const pw = right - left,
    ph = bottom - top,
    n = rows.length,
    cw = pw / Math.max(1, n),
    rh = ph / Math.max(1, n);
  const axisX = axisScale(rows.flatMap((r) => numberValue(r[0]) ?? [])),
    axisY = axisScale(
      rows.flatMap((r) =>
        numeric && numberValue(r[0]) === null
          ? []
          : r.slice(1).flatMap((v) => numberValue(v) ?? []),
      ),
      !line && !scatter,
    );
  const x = (r: number) =>
    numeric
      ? left + pw * axisX.at(numberValue(rows[r][0])!)
      : left + cw * (r + 0.5);
  const y = (v: number) => bottom - ph * axisY.at(v),
    bx = (v: number) => left + pw * axisY.at(v);
  const catStep = Math.ceil(
    n / Math.max(1, Math.floor((bar ? ph : pw) / (bar ? f * 1.4 : f * 4.4))),
  );
  const axisLabel = (v: number, vs: typeof axisX.ticks) => {
    const label = formatNumber(v);
    return vs.some((q) => q.value !== v && formatNumber(q.value) === label)
      ? v.toLocaleString("de-DE", {
          maximumSignificantDigits: 17,
          notation: "scientific",
        })
      : label;
  };
  const title = (s: string) => <title>{s}</title>;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={chartNames[c.type]}
      data-chart-type={c.type}
      fontFamily={it.font ?? "sans-serif"}
      fontSize={f}
      fill={it.color}
    >
      <rect width={w} height={h} fill="#ffffff" rx={Math.min(8, f / 2)} />
      {c.title && (
        <text
          data-field="title"
          x={w / 2}
          y={f * 1.4}
          textAnchor="middle"
          fontWeight="bold"
        >
          {title(c.title)}
          {short(c.title, Math.floor((w / f) * 1.25))}
        </text>
      )}
      {axisY.ticks.map((t, i) =>
        bar ? (
          <g key={i}>
            <line
              x1={left + pw * t.at}
              x2={left + pw * t.at}
              y1={top}
              y2={bottom}
              stroke={t.value === 0 ? "#67786d" : "#dce4df"}
            />
            <text
              x={left + pw * t.at}
              y={bottom + f * 1.15}
              textAnchor="middle"
              fontSize={f * 0.85}
            >
              {axisLabel(t.value, axisY.ticks)}
            </text>
          </g>
        ) : (
          <g key={i}>
            <line
              x1={left}
              x2={right}
              y1={bottom - ph * t.at}
              y2={bottom - ph * t.at}
              stroke={t.value === 0 ? "#67786d" : "#dce4df"}
            />
            <text
              x={left - 5}
              y={bottom - ph * t.at + f * 0.32}
              textAnchor="end"
              fontSize={f * 0.85}
            >
              {axisLabel(t.value, axisY.ticks)}
            </text>
          </g>
        ),
      )}
      {numeric
        ? axisX.ticks.map((t, i) => (
            <text
              key={i}
              x={left + pw * t.at}
              y={bottom + f * 1.15}
              fontSize={f * 0.85}
              textAnchor="middle"
            >
              {axisLabel(t.value, axisX.ticks)}
            </text>
          ))
        : rows.map((r, i) =>
            i % catStep ? null : (
              <text
                key={i}
                x={bar ? left - 5 : x(i)}
                y={bar ? top + (i + 0.5) * rh + f * 0.3 : bottom + f * 1.15}
                textAnchor={bar ? "end" : "middle"}
                fontSize={f * 0.9}
              >
                {title(r[0])}
                {short(
                  r[0],
                  Math.max(
                    3,
                    Math.floor(
                      (bar ? left - f * 1.5 : cw * catStep) / (f * 0.58),
                    ),
                  ),
                )}
              </text>
            ),
          )}
      {series.map((name, k) => {
        const color = chartColor(c, k, palette),
          points = rows.map((r, i) => {
            const v = numberValue(r[k + 1]);
            return v === null || (numeric && numberValue(r[0]) === null)
              ? null
              : { v, x: x(i), y: y(v), r: i };
          });
        let next = true;
        const path = points
          .map((p) => {
            if (!p) {
              next = true;
              return "";
            }
            const cmd = next ? "M" : "L";
            next = false;
            return cmd + p.x + " " + p.y;
          })
          .join(" ");
        return (
          <g key={k} data-series={k} fill={color}>
            {line && (
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth={f * 0.17}
                strokeLinejoin="round"
              />
            )}
            {points.map((p, i) => {
              if (!p) return null;
              const hint = title(
                name + " · " + rows[i][0] + " · " + formatNumber(p.v),
              );
              if (line || scatter)
                return (
                  <circle
                    key={i}
                    data-row={i}
                    cx={p.x}
                    cy={p.y}
                    r={Math.max(2, f * 0.22)}
                  >
                    {hint}
                  </circle>
                );
              const band = ((bar ? rh : cw) * 0.76) / series.length;
              return bar ? (
                <rect
                  key={i}
                  x={Math.min(bx(0), bx(p.v))}
                  width={Math.abs(bx(0) - bx(p.v))}
                  y={top + rh * (i + 0.12) + k * band}
                  height={band * 0.94}
                >
                  {hint}
                </rect>
              ) : (
                <rect
                  key={i}
                  x={left + cw * (i + 0.12) + k * band}
                  width={band * 0.94}
                  y={Math.min(y(0), p.y)}
                  height={Math.abs(y(0) - p.y)}
                >
                  {hint}
                </rect>
              );
            })}
          </g>
        );
      })}
      {[bar ? yLabel : xLabel, bar ? xLabel : yLabel].map((s, i) =>
        s ? (
          <text
            key={i}
            data-field={i === Number(bar) ? "xLabel" : "yLabel"}
            transform={
              i
                ? `translate(${f} ${(top + bottom) / 2}) rotate(-90)`
                : undefined
            }
            x={i ? 0 : (left + right) / 2}
            y={i ? 0 : bottom + f * 2.35}
            textAnchor="middle"
          >
            {title(s)}
            {short(s, Math.floor(((i ? ph : pw) / f) * 1.6))}
          </text>
        ) : null,
      )}
      {series.slice(0, shown).map((s, k) => {
        const width = w / Math.min(legendCols, shown),
          x = 6 + (k % legendCols) * width,
          y =
            h - (nLegend - 1 - Math.floor(k / legendCols)) * f * 1.2 - f * 0.35;
        return (
          <Fragment key={k}>
            <rect
              x={x}
              y={y - f * 0.7}
              width={f * 0.7}
              height={f * 0.7}
              fill={chartColor(c, k, palette)}
            />
            <text x={x + f} y={y} fontSize={f * 0.85}>
              {title(s)}
              {short(
                k === shown - 1 && series.length > shown
                  ? s + " +" + (series.length - shown)
                  : s,
                Math.floor(((width - f * 1.4) / f) * 1.8),
              )}
            </text>
          </Fragment>
        );
      })}
    </svg>
  );
}
