import { labelStyle } from "./label-style";
import { Fragment } from "react";
import {
  numberValue,
  chartNames,
  contrastOnWhite,
  chartColors,
  chartLayout,
  axisScale,
  formatNumber,
} from "./chart";
import type { Item } from "./model";
const short = (s: string, n: number) =>
  s.length <= n ? s : s.slice(0, Math.max(1, n - 1)) + "…";
export function ChartArt({ it, palette }: { it: Item; palette?: string[] }) {
  const c = it.chart!,
    w = it.w,
    h = it.h,
    line = c.type === "line",
    scatter = c.type === "scatter",
    bar = c.type === "bar";
  const {
    selection, titleSize, horizontal,vertical,
    legend: layout,
    f,
    numeric,
    xLabel,
    yLabel,
    left,
    right,
    top,
    bottom,
    skip,
    status,
    statusFont,
    statusLine,
    trends,
  } = chartLayout(c, w, h);
  const keys = [0, ...selection.indices.map((k) => k + 1)],
    colors = chartColors(c, palette),
    [head, ...rows] = c.data.map((row) => keys.map((k) => row[k])),
    series = head
      .slice(1)
      .map((v, i) => v || "Reihe " + (1 + selection.indices[i]));
  const pw = right - left,
    ph = bottom - top,
    n = rows.length,
    cw = pw / Math.max(1, n),
    rh = ph / Math.max(1, n);
  const axisX = axisScale(rows.flatMap((r) => numberValue(r[0]) ?? [])),
    axisY = c.life?{at:(v:number)=>(v+1)/2,ticks:c.life.ticks.map((_,i)=>({value:i/2-1,at:i/4}))}:axisScale(
      [...rows.flatMap((r, i) =>
        skip.includes(i) ? [] : r.slice(1).flatMap((v) => numberValue(v) ?? []),
      ),...trends.flatMap(t=>t?[t.y1,t.y2]:[])],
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
    if(c.life)return short(c.life.ticks[Math.round(2*(v+1))],Math.max(3,Math.floor(left/(f*.47))-2));
    const label = formatNumber(v);
    return vs.some((q) => q.value !== v && formatNumber(q.value) === label)
      ? v.toLocaleString("de-DE", {
          maximumSignificantDigits: 17,
          notation: "scientific",
        })
      : label;
  };
  function label(key:string){
    const value=c.labels?.[key];
    return value?{...labelStyle(value),fill:value.color}:undefined;
  }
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
      fill={contrastOnWhite(it.color) >= 4.5 ? it.color : "#24342d"}
    >
      <rect width={w} height={h} fill="#ffffff" rx={Math.min(8, f / 2)} />
      {c.title && (
        <text
          data-field="title" style={label("title")}
          x={w / 2}
          y={f * .4 + titleSize}
          textAnchor="middle"
          fontWeight="bold"
        >
          {title(c.title)}
          {short(c.title, Math.floor((w / titleSize) * 1.25))}
        </text>
      )}
      {status.map((label, i) => (
        <text
          key={label}
          data-field={label === selection.summary ? "selection" : "excluded"}
          x={w / 2}
          y={top - (status.length - 1 - i) * statusLine - 4}
          textAnchor="middle"
          fontSize={statusFont}
          fill="#43594d"
        >
          {label}
        </text>
      ))}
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
        const color = colors[selection.indices[k]],
          points = rows.map((r, i) => {
            const v = numberValue(r[k + 1]);
            return v === null || skip.includes(i)
              ? null
              : { v, x: x(i), y: y(v), r: i };
          });
        let next = true;
        const path = points
          .map((p) => {
            if (!p) {
              if(!c.life) next = true;
              return "";
            }
            const cmd = next ? "M" : "L";
            next = false;
            return cmd + p.x + " " + p.y;
          })
          .join(" ");
        return (
          <g key={k} data-series={selection.indices[k]} fill={color}>
            {trends[k]&&<line data-trendline={selection.indices[k]}
              x1={left+pw*axisX.at(trends[k]!.x1)} x2={left+pw*axisX.at(trends[k]!.x2)}
              y1={y(trends[k]!.y1)} y2={y(trends[k]!.y2)}
              stroke={color} strokeWidth={Math.max(1.5,f*.14)} strokeDasharray={f*.55+" "+f*.35}>
              {title(name+" · lineare Regression · n="+trends[k]!.n+(trends[k]!.r2===null?"":" · R²="+formatNumber(trends[k]!.r2!)))}
            </line>}
            {line && (
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth={c.life?.widths[selection.indices[k]]??f * 0.17}
                strokeLinejoin="round"
                strokeDasharray={
                  k >= 6 ? [f * (1 + (k % 3)), f * 0.35].join(" ") : undefined
                }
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
                    r={c.life?Math.min(Math.max(3,cw*.24),Math.max(8,c.life.widths[selection.indices[k]]*.8)):Math.max(2, f * 0.22)}
                  >
                    {hint}
                  </circle>
                );
              const band = ((bar ? rh : cw) * 0.76) / series.length;
              const dx = left + cw * (i + 0.12) + k * band,
                dy = top + rh * (i + 0.12) + k * band;
              return (
                <Fragment key={i}>
                  {p.v === 0 && (
                    <line
                      data-zero=""
                      x1={bar ? bx(0) : dx}
                      x2={bar ? bx(0) : dx + band * 0.94}
                      y1={bar ? dy : y(0)}
                      y2={bar ? dy + band * 0.94 : y(0)}
                      stroke={color}
                      strokeWidth={1.5}
                    >
                      {hint}
                    </line>
                  )}
                  {bar ? (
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
                  )}
                </Fragment>
              );
            })}
          </g>
        );
      })}
      {[bar ? yLabel : xLabel, bar ? xLabel : yLabel].map((s, i) =>
        s ? (
          <text
            key={i}
            style={{...label(i === Number(bar) ? "xLabel":"yLabel"),fontSize:i?vertical:horizontal}}
            data-field={i === Number(bar) ? "xLabel" : "yLabel"}
            transform={
              i
                ? `translate(${vertical} ${(top + bottom) / 2}) rotate(-90)`
                : undefined
            }
            x={i ? 0 : (left + right) / 2}
            y={i ? 0 : bottom + f * 1.35 + horizontal}
            textAnchor="middle"
          >
            {title(s)}
            {short(s, Math.floor(((i ? ph : pw) / (i ? vertical : horizontal)) * 1.6))}
          </text>
        ) : null,
      )}
      {series.slice(0, layout.count).map((s, k) => {
        const width = w / layout.cols,
          x = 5 + (k % layout.cols) * width,
          y =
            h -
            (layout.rows - 1 - Math.floor(k / layout.cols)) *
              layout.lineHeight -
            4,
          font = c.labels?.["legend"+selection.indices[k]]?.size??layout.font,
          cap = Math.max(4, Math.floor((width - font - 9) / (font * 0.64))),
          legendText =
            s.length <= cap
              ? s
              : short(selection.indices[k] + 1 + "·" + s, cap);
        return (
          <g key={k} data-legend={selection.indices[k]} data-field={"legend"+selection.indices[k]}>
            <rect
              x={x}
              y={y - font * 0.72}
              width={font * 0.72}
              height={font * 0.72}
              fill={colors[selection.indices[k]]}
            />
            <text style={label("legend"+selection.indices[k])} x={x + font} y={y} fontSize={font}>
              {title(s)}
              {legendText}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
