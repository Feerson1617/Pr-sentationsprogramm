import { labelStyle } from "./label-style";
import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Plus, Minus, Clock3 } from "lucide-react";
import { createPortal } from "react-dom";
import { type Item, type Clock, remaining, formatTime } from "./model";
import { Modal } from "./ui";
import { timerCaption } from "./timer-caption";
export type TimerOp = "toggle" | "adjust" | "reset";
type Operate = (op: TimerOp, delta?: number) => void;
import { useWidgetBounds } from "./widgets/layout";
export function HoldButton({
  plus,
  label,
  act,
}: {
  plus: boolean;
  label: string;
  act: () => void;
}) {
  const repeat = useRef<ReturnType<typeof setTimeout> | null>(null),
    pointer = useRef<number | null>(null),
    skipClick = useRef(false),
    latest = useRef(act);
  latest.current = act;
  const stop = () => {
    if (repeat.current !== null) clearTimeout(repeat.current);
    repeat.current = null;
    pointer.current = null;
  };
  useEffect(() => {
    const blur = () => stop();
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    return () => {
      stop();
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
    };
  }, []);
  return (
    <button
      type="button"
      className="hold-button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button !== 0 || pointer.current !== null) return;
        pointer.current = e.pointerId;
        skipClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        latest.current();
        const tick = () => {
          if (pointer.current === null) return;
          latest.current();
          repeat.current = setTimeout(tick, 140);
        };
        repeat.current = setTimeout(tick, 420);
      }}
      onPointerUp={(e) => {
        if (pointer.current === e.pointerId) stop();
      }}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        if (!skipClick.current || e.detail === 0) latest.current();
        skipClick.current = false;
      }}
    >
      {plus ? <Plus /> : <Minus />}
    </button>
  );
}
export function Countdown({
  it,
  clock,
  operate,
}: {
  it: Item;
  clock?: Clock;
  operate?: Operate;
}) {
  const [now, setNow] = useState(Date.now),
    [expanded, expand] = useState(false);
  const { ref, width, height, scale } = useWidgetBounds();
  useEffect(() => {
    if (clock?.end == null) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= clock.end!) clearInterval(id);
    }, 150);
    return () => clearInterval(id);
  }, [clock?.end]);
  const left = remaining(clock, it.seconds ?? 300, Math.max(now, Date.now())),
    running = clock?.end != null && left > 0;
  const caption=timerCaption(it.timerName,it.w,it.h,it.timerStyle?.size);
  const ratio = height > 0 ? width / height : it.w / (it.h*(1-(caption?.fraction??0)));
  const wide = ratio >= 1.55 && (!operate || (width >= 225 && height >= 152));
  const compact = !!operate && (width < (wide?104:140) || height < 135);
  const seconds = Math.ceil(left / 1000),
    time = formatTime(left),
    c = 2 * Math.PI * 85;
  const controlSize = 44 / (scale || 1);
  const buttons = (dialog = false) => (
    <div className={"time-fields" + (dialog ? " in-dialog" : "")}>
      {[
        ["Minuten", Math.floor(seconds / 60), 60],
        ["Sekunden", String(seconds % 60).padStart(2, "0"), 1],
      ].map(([unit, num, step]) => (
        <div className="time-field" key={unit}>
          {operate && (
            <HoldButton
              plus
              label={unit + " erhöhen"}
              act={() => operate("adjust", Number(step))}
            />
          )}
          <div className="time-value">
            <b>{num}</b>
            <small>{unit}</small>
          </div>
          {operate && (
            <HoldButton
              plus={false}
              label={unit + " verringern"}
              act={() => operate("adjust", -Number(step))}
            />
          )}
        </div>
      ))}
    </div>
  );
  const transport = (inDialog=false) =>
    operate && (
      <div className="timer-transport">
        <button
          aria-label={running ? "Pausieren" : "Starten"}
          title={running ? "Pausieren" : "Starten"}
          disabled={left === 0}
          onClick={() => operate("toggle")}
        >
          {running ? <Pause /> : <Play />}
        </button>
        {!wide&&!inDialog&&<button title="Zeit einstellen" aria-label="Zeit einstellen" onClick={()=>expand(true)}><Clock3/></button>}
        <button
          aria-label="Zurücksetzen"
          title="Zurücksetzen"
          onClick={() => operate("reset")}
        >
          <RotateCcw />
        </button>
      </div>
    );
  const body = (
    <div
      ref={ref}
      className={
        "countdown " +
        (wide ? "wide-time" : "round-time") +
        (compact ? " compact-time" : "")
      }
      data-layout={wide ? "wide" : "round"}
      style={
        {
          color: it.color,
          "--touch": controlSize + "px",
        } as React.CSSProperties
      }
    >
      <div className="ring-column">
        <svg viewBox="0 0 200 200" role="img" aria-label={"Countdown " + time}>
          <circle
            cx="100"
            cy="100"
            r="85"
            fill="none"
            stroke="currentColor"
            opacity=".16"
            strokeWidth="7"
          />
          <circle
            cx="100"
            cy="100"
            r="85"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={
              c *
              (1 -
                Math.min(
                  1,
                  left / Math.max(1, clock?.span ?? (it.seconds ?? 300) * 1000),
                ))
            }
            transform="rotate(-90 100 100)"
          />
          <text
            x="100"
            y="106"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="DM Sans, sans-serif"
            fontWeight="600"
            fontSize={time.length > 5 ? 30 : 40}
          >
            {time}
          </text>
          <text
            x="100"
            y="130"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="DM Sans, sans-serif"
            fontSize="10"
            letterSpacing="2"
          >
            {left <= 0 ? "ABGELAUFEN" : "MINUTEN"}
          </text>
        </svg>
        {operate && (
          <div
            className="timer-hit"
            onDoubleClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {compact ? (
              <button
                title="Countdown bedienen"
                aria-label="Countdown bedienen"
                onClick={() => expand(true)}
              >
                <TimerGlyph />
              </button>
            ) : (
              transport()
            )}
          </div>
        )}
      </div>
      {wide && (
        <div
          className="adjustments"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {buttons()}
        </div>
      )}
      {expanded &&
        operate &&
        createPortal(
          <Modal title="Countdown bedienen" close={() => expand(false)}>
            <div className="timer-dialog">
              {caption&&<strong className="timer-dialog-name" style={labelStyle(it.timerStyle)}>{caption.value}</strong>}
              {buttons(true)}
              {transport(true)}
            </div>
          </Modal>,
          document.body,
        )}
    </div>
  );
  // Keep the measured body mounted when a name is added or removed.
  return <div className={"countdown-shell"+(caption?" countdown-named":"")}>
    {body}
    {caption&&<svg className="timer-caption" role="img" aria-label={caption.value}
      style={{height:caption.fraction*100+"%"}}
      viewBox={`0 0 ${it.w} ${caption.height}`}>
      <rect x={it.w*.025} y={caption.height*.05} width={it.w*.95} height={caption.height*.9}
        rx={Math.min(caption.height*.18,12)} fill="#fff" stroke={it.color}
        strokeWidth={Math.min(2,Math.max(.5,it.w*.005))}/>
      {caption.lines.map((line,i)=><text key={i} x={it.w/2}
        y={caption.height/2+(i-(caption.lines.length-1)/2)*caption.font*1.1}
        dominantBaseline="central" textAnchor="middle" fill={it.timerStyle?.color??"#243229"}
        fontFamily="DM Sans, sans-serif" fontWeight={it.timerStyle?.bold===false?400:600}
        fontStyle={it.timerStyle?.italic?"italic":undefined}
        textDecoration={it.timerStyle?.underline?"underline":undefined} fontSize={caption.font}
        textLength={Math.min(it.w*.9,caption.font*Array.from(line).length*.66)}
        lengthAdjust="spacingAndGlyphs">{line}</text>)}
    </svg>}
  </div>;
}
function TimerGlyph() {
  return <Play />;
}
