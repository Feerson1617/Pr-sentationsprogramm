import { settleSize } from "./keyboard-format";
import { sideCrop } from "./image-crop";
import { concealed as isConcealed, coverBatches, hiddenDataSources, shownAt, canTransformSelection } from "./cover";
import { startList } from "./auto-list";
import { ImageFrame } from "./ImageFrame";
import { outsideSlide } from "./geometry";
import { captionClipped } from "./text-fit";
import { labelBox, lineLabelPlacement } from "./shape-label";
import {Dock,Aim,Marker} from "./LivingView";
import type {LivingAction,Binding} from "./living";
import {addPrintTargets} from "./method-print";
import {markBox} from "./references";
import { CardBoard } from "./CardBoard";
import { relationCard,canStartRelation } from "./board-generators";
import {
  connector,
  isLine,
  dragEnd,
  resolveLine,
  vertices,effectPosition,
  arrowTip,
} from "./connectors";
import {LifeLines} from "./LifeLines";
import { ChartArt } from "./ChartArt";
import { TableElement, type TableControls } from "./TableElement";
import { LocalPlayback } from "./LocalPlayback";
import { DocumentCamera } from "./camera/DocumentCamera";
import {
  grips,
  gripPoint,
  resizeSelection,
  rotateSelection,
  selectionFrame,
  type Grip,
  type Changes,
  type Guides,
} from "./transform";
import { BoardInput, type BoardInputProps } from "./BoardInput";
import { inkColor, linePath } from "./board";
import {
  bounds,
  outerBox,
  limitTranslation,
  snapAxis,
  magnet,
  overlaps,
  slidePoint,
  type Box,
} from "./geometry";
import { Application } from "./Application";
import {ValueSquareWidget,ValueLegendWidget,type ValueControls} from "./ValueSquare";
import {valueSource} from "./value-square";
import { excludesTouchMenu, useTouchMenu } from "./useTouchMenu";
import { stackItems } from "./layers";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link2, LockKeyhole, RotateCw, Eye, EyeOff, Plus } from "lucide-react";
import { WallClock } from "./WallClock";
import { type Doc, type Slide, type Item, type Clock } from "./model";
import { cleanHTML } from "./storage";

import { Countdown, type TimerOp } from "./Countdown";
export type { TimerOp } from "./Countdown";
type Edit = {
  livingAction?:(id:string,action:LivingAction)=>void;
  aiming?:string;
  bindPoint?:(binding?:Binding)=>void;
  selected: string[];
  select: (id: string, multi: boolean) => void;
  clear: () => void;
  selectMany: (ids: string[], add: boolean) => void;
  transform: (changes: Changes) => void;
  pasteMenu?: (x: number, y: number) => void;
  move: (dx: number, dy: number, id: string) => void;

  text: (id: string, html: string) => void;
  editing: string | null;
  setEditing: (id: string | null) => void;
  snap: boolean;
  menu: (id: string, x: number, y: number, quick?: boolean) => void;
};
export function useFit(width: number, height: number) {
  const ref = useRef<HTMLDivElement>(null),
    [scale, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      set(Math.min(el.clientWidth / width, el.clientHeight / height));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);
  return { ref, scale };
}
function ShapeArt({ it }: { it: Item }) {
  const w = it.w,
    h = it.h,
    p = (it.strokeWidth ?? 0) / 2;
  const props = {
    fill: it.fill,
    stroke: it.stroke ?? it.color,
    strokeWidth: it.strokeWidth,
  };
  return (
    <svg style={isLine(it)?{overflow:"visible"}:undefined} viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" aria-hidden>
      {it.shape === "ellipse" ? (
        <ellipse
          {...props}
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(1, w / 2 - p)}
          ry={Math.max(1, h / 2 - p)}
        />
      ) : it.shape === "triangle" ? (
        <polygon
          {...props}
          points={`${w / 2},${p} ${w - p},${h - p} ${p},${h - p}`}
        />
      ) : it.shape === "line" || it.shape === "arrow" ? (
        <g
          stroke={it.stroke || it.fill}
          strokeWidth={it.strokeWidth || 4}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {(() => {
            const pts = vertices(it),
              head = connector(it).head;
            const path = (p: typeof pts) =>
              p.map((v) => v.x + "," + v.y).join(" ");
            const tip = (p: typeof pts) =>
              arrowTip(
                p[0],
                p.find((v) => Math.hypot(v.x - p[0].x, v.y - p[0].y) > 0.001) ??
                  p[0],
                it.strokeWidth || 4,
              );
            return (
              <>
                <polyline points={path(pts)} />
                {it.connection?.effect&&<g transform={`translate(${effectPosition(it).x} ${effectPosition(it).y})`} strokeWidth={1.5}>
                  <circle r={13} fill="white"/><text fill={it.stroke||it.color} textAnchor="middle" stroke="none" fontWeight={700} fontSize={22} y={7}>{it.connection.effect}</text>
                </g>}
                {["start", "both"].includes(head) && (
                  <polyline points={path(tip(pts))} />
                )}
                {["end", "both"].includes(head) && (
                  <polyline points={path(tip([...pts].reverse()))} />
                )}
              </>
            );
          })()}
        </g>
      ) : (
        <rect
          {...props}
          x={p}
          y={p}
          width={Math.max(1, w - 2 * p)}
          height={Math.max(1, h - 2 * p)}
          rx={it.shape === "round" ? Math.min(w, h) * 0.12 : 0}
        />
      )}
    </svg>
  );
}
export function TextBody({
  it,
  editing,
  onInput,
  onFinish,
  caretEnd = false,
  editorMarks = false,
}: {
  it: Item;
  editing: boolean;
  onInput?: (html: string) => void;
  onFinish?: () => void;
  caretEnd?: boolean;
  editorMarks?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!editing && el.innerHTML !== it.html) el.innerHTML = it.html ?? "";
  }, [it.id, it.html, editing]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (editing && el.innerHTML !== it.html) el.innerHTML = it.html ?? "";
    if (editing) {
      el.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(el);
      if (caretEnd) range.collapse(false);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    }
  }, [it.id, editing]);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const body = ref.current,
      el = body?.parentElement;
    if (!editorMarks || !el || !(body instanceof HTMLElement)) return;
    const check = () => setOverflow(captionClipped(body));
    check();
    const ro = new ResizeObserver(check);
    ro.observe(body);
    ro.observe(el);
    const fonts = document.fonts;
    fonts.addEventListener("loadingdone", check);
    return () => {
      ro.disconnect();
      fonts.removeEventListener("loadingdone", check);
    };
  }, [
    it.html,
    it.font,
    it.size,
    it.leading,
    it.weight,
    it.w,
    it.h,
    editing,
    editorMarks,
  ]);
  return (
    <>
      <div
        ref={ref}
        className="text-body"
        contentEditable={editing}
        suppressContentEditableWarning
        role={editing ? "textbox" : undefined}
        aria-label={
          editing
            ? it.kind === "shape"
              ? "Formbeschriftung"
              : "Text auf der Folie"
            : undefined
        }
        onKeyDown={(e) => {
          if (
            editing &&
            e.key === " " &&
            !e.nativeEvent.isComposing &&
            startList(e.currentTarget)
          ) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onBeforeInput={(e) => {
          if (editing && e.data === " " && startList(e.currentTarget))
            e.preventDefault();
        }}
        onPaste={(e) => {
          if (editing) {
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            document.execCommand(
              html ? "insertHTML" : "insertText",
              false,
              html ? cleanHTML(html) : e.clipboardData.getData("text/plain"),
            );
          }
        }}
        onInput={(e) => {
          settleSize(e.currentTarget);
          if (editing)
            onInput?.(
              it.kind === "shape" &&
                !e.currentTarget.textContent?.trim() &&
                !e.currentTarget.innerText.trim() &&
                !e.currentTarget.querySelector("li")
                ? ""
                : cleanHTML(e.currentTarget.innerHTML),
            );
        }}
        onBlur={onFinish}
        style={{
          fontFamily:
            JSON.stringify(it.font || "DM Sans") +
            ', "STIX Two Text", sans-serif',
          fontSize: it.size ?? (it.kind === "shape" ? 26 : undefined),
          fontWeight: it.weight,
          lineHeight: it.leading,
          color: it.color,
          background: it.kind === "shape" ? undefined : it.fill,
          textAlign: isLine(it) ? "center" : it.align ?? (it.kind === "shape" ? "center" : undefined),
        }}
      />
      {editorMarks && overflow && !editing && (
        <span
          className="label-overflow"
          title="Text abgeschnitten. Zum Bearbeiten doppelklicken oder den Rahmen vergrößern."
          aria-label={
            it.kind === "text" ? "Textfeld gekürzt" : "Beschriftung gekürzt"
          }
        >
          …
        </span>
      )}
    </>
  );
}
interface ShapeEditing {
  selected: boolean;
  id: string | null;
  seed: boolean;
  start: (id: string) => void;
  input: (id: string, html: string) => void;
  finish: () => void;
  select: (id: string) => void;
}
export function ShapeLabel({
  it,
  editing,
  controls,
  editorMarks = false,
}: {
  it: Item;
  editing: boolean;
  editorMarks?: boolean;
  controls?: ShapeEditing;
}) {
  const box = labelBox(it);
  return (
    <div
      className={"shape-label" + (isLine(it) ? " line-label" : "")}
      style={{
        justifyContent:
          isLine(it) ? "center" : it.verticalAlign === "top"
            ? "flex-start"
            : it.verticalAlign === "bottom"
              ? "flex-end"
              : "center",
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        transform: isLine(it) ? "rotate(" + lineLabelPlacement(it).angle + "deg)" : undefined,
      }}
    >
      <TextBody
        it={it}
        editing={editing}
        editorMarks={editorMarks}
        caretEnd={controls?.seed}
        onInput={(html) => controls?.input(it.id, html)}
        onFinish={controls?.finish}
      />
    </div>
  );
}
declare const __FOLIO_CLOCK_REVISIONS__: string[];
const clockRevisions = new Set([
  ...__FOLIO_CLOCK_REVISIONS__,
  // The original bundled stopwatch and phases in existing presentations.
  "752ecc7777598692b63619336330a0da97eb1086b72ce1e544042441f8d85237",
  "8872adffc20b6a6bcd77c88da5e8e92da9b2d36b347e984eeda453c9a555b4d9",
  // Codex-tested revisions from 119db317 remain active across slides.
  "3b5cbbe868f9dbf532148fffe233cdaad153e15b50980beec7bc2495fda873d0",
  "276cea9612e28a8f77c251672138536e1db943c28eaa9fa07e732da2a397d793",
  // Previously shipped Feinschliff clocks retain their instances across slide changes.
  "9e8bf7ce90080b88fd28e4c3d699d37f68e817fc2dcb524e8aa2dd116e951024",
  "4ef4095e1c7642b2c6acbed0c521ae818e86d3c191dafa335485f576cb2858a9",
  "ad87309ceb0dc804bf00c2a7ee1725c180e803d98d124c77b24cf98f14947069",
]);
// Reserve the right corner for resizing and the chart shortcut. Keep
// the same handle placement for the entire drag, including at the top edge.
function tableGrip(it: Item, scale: number, height: number, live: boolean, selected: boolean, items: Item[]) {
  // Keep the grip clear of neighbouring objects at every zoom level. A
  // transparent control must not take a tap intended for a heading above it.
  const room = live ? 110 : 86;
  const offset = "calc(100% + 64 * var(--screen-pixel,1px))";
  const right = "calc(88 * var(--screen-pixel,1px))";
  const above = {right,bottom:offset};
  const below = {right:"0px", top:offset, bottom:"auto"};
  const top = it.y * scale >= room, bottom = (height-it.y-it.h)*scale >= room;
  const w = (live ? 44 : 28)/scale, h = (live ? 44 : 20)/scale;
  const angle = it.rotation * Math.PI / 180, c=Math.cos(angle), s=Math.sin(angle);
  const free = (x:number,y:number) => {
    const dx=x+(w-it.w)/2, dy=y+(h-it.h)/2;
    const rect=outerBox({...it,x:it.x+(it.w-w)/2+c*dx-s*dy,y:it.y+(it.h-h)/2+s*dx+c*dy,w,h});
    return !items.some(o=>o.id!==it.id&&!o.hidden&&!o.locked&&overlaps(rect,outerBox(o)));
  };
  if(it.table?.ratings && it.x*scale>=62 && free(-54/scale,0))
    return {left:"calc(-54 * var(--screen-pixel,1px))",right:"auto",top:"0px",bottom:"auto"};
  if(top && free(it.w-88/scale-w,-64/scale-h))return above;
  if(bottom && free(it.w-w,it.h+64/scale))return below;
  if(!top&&!bottom)return {right,top:"calc(9 * var(--screen-pixel,1px))",bottom:"auto"};
  // When neither margin is clear, select the table before using its handle.
  return {...(top?above:below),...(!selected ? {visibility:"hidden" as const} : {})};
}

export function SlideSurface({
  doc,
  slide,
  edit,
  clocks = {},
  operate,
  applications,
  boardInput,
  onLink,
  tableControls,
  onChartEdit,
  extendRelationNode,
  connectRelationNodes,
  valueControls,
  contextControls,
  quickControls = false,
  screenScale = 1,
  uncovered,
  uncover,
  editorMarks = false,
  opacityPreview,
  shapeEditing,
  camera,
  step,
}: {
  doc: Doc;
  slide: Slide;
  edit?: Edit;
  clocks?: Record<string, Clock>;
  applications?: {
    generation: Record<string, number>;
    max: string;
    tools: boolean;
    blanked?: boolean;
    session?: number;
  };
  onLink?: (id: string) => void;
  tableControls?: TableControls;
  onChartEdit?: (id: string, field?: string) => void;
  extendRelationNode?: (id:string)=>void;
  connectRelationNodes?: (source:string,target:string)=>void;
  valueControls?:ValueControls;
  contextControls?: Pick<Edit, "menu" | "pasteMenu" | "clear">;
  quickControls?: boolean;
  screenScale?: number;
  uncovered?: string[];
  uncover?: (id: string) => void;
  editorMarks?: boolean;
  opacityPreview?: number | null;
  shapeEditing?: ShapeEditing;
  camera?: {
    session: number;
    stills?: Map<string, import("./camera/DocumentCamera").FrozenView>;
    adopt: (
      it: Item,
      data: string,
      view?: Item["cropRect"],
      aspect?: number,
    ) => void;
  };
  step?: number;
  boardInput?: Omit<BoardInputProps, "items">;
  operate?: (id: string, op: TimerOp, delta?: number) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  // A board can repeat a completed drag as a second, reversed mouse
  // sequence. Keep only the contact coordinates, never the release point.
  type Contact = { x: number; y: number };
  const completed = useRef<{
    start: Contact; end: Contact; time: number; ids: Set<string>;
  } | null>(null);
  const drag = useRef<{
    parts: Item[];
    grip?: Grip;
    pointer: number;
    start: Contact;
    last?: Contact;
    replay?: { origin: Contact; down: number; select?: string; ignored?: boolean };
    started: boolean;
    scale: {x:number;y:number};
    others: Box[];
    travel: {x:number;y:number};
  } | null>(null);
  const [axisRequest,requestAxis]=useState<{board:string;id:number;axis:"x"|"y"}>();
  const relationDrag=useRef<{id:string;pointer:number;x:number;y:number;start:{x:number;y:number};moved:boolean}|null>(null);
  const [relationPreview,setRelationPreview]=useState<{from:{x:number;y:number};to:{x:number;y:number};target?:string}|null>(null);
  const relationSkip=useRef(0);
  useEffect(()=>{relationDrag.current=null;setRelationPreview(null);},[slide.id,boardInput?.tool,!!edit]);
  // React may batch a continuous move behind a discrete pointer-up. Retain the
  // actual projection, including its snap decision, independently of paint.
  const projected = useRef<Changes | null>(null);
  const [preview, setPreview] = useState<Changes>(new Map());
  const [guides, setGuides] = useState<Guides>({});
  const endpoint = useRef<{ item: Item; n: 0 | 1; pointer: number; start: {x:number;y:number} } | null>(
    null,
  );
  const turning = useRef<{
    pointer: number;
    parts: Item[];
    cx: number;
    cy: number;
    angle: number;
    start: {x:number;y:number};
  } | null>(null);
  const items = stackItems(doc, slide);
  const draftItems = items.map((it) =>
    preview.has(it.id) ? { ...it, ...preview.get(it.id) } : it,
  );
  const byId = new Map(draftItems.map((it) => [it.id, it]));
  if(!edit)addPrintTargets(draftItems,byId);
  const drawn = new Map(draftItems.map((it) => [it.id, resolveLine(it, byId)]));

  const revealed = React.useMemo(()=>uncovered === undefined ? undefined : new Set(uncovered),[uncovered]);
  const concealed = (it: Item) => isConcealed(it, revealed);
  const suppressedData = React.useMemo(() => uncovered === undefined ? new Set<string>() :
    hiddenDataSources(doc, slide, new Set(uncovered), step), [doc, slide, uncovered, step]);
  const markedVisible=(it:Item)=>{
    const ends=it.connection?.ends,mark=ends?.[1].mark;
    if(!ends||!mark)return true;
    const target=byId.get(ends[1].target!);
    return !!target&&!!markBox(target,mark)&&ends.every(e=>{
      const obj=byId.get(e.target!);
      return obj&&!concealed(obj)&&shownAt(obj,step)&&!suppressedData.has(obj.id);
    });
  };
  const aiming=edit?.aiming?drawn.get(edit.aiming):undefined;
  const sourceVisible = (it: Item) => markedVisible(it)&&!suppressedData.has(it.id)&&!(it.kind==="valueLegend"&&valueSource(doc,it)?.hidden);
  const visible = (it: Item) => byId.has(it.id) && !concealed(it) && shownAt(it, step) && sourceVisible(it);
  const targets = new Map(
    coverBatches(items.filter(sourceVisible), revealed, step).map(batch => [batch[batch.length - 1].id, batch] as const),
  );
  const picked = items.filter((it) => edit?.selected.includes(it.id));
  const frame = !picked.some(i=>suppressedData.has(i.id)) && canTransformSelection(picked, revealed, step)
    ? selectionFrame(picked.map((it) => drawn.get(it.id)!))
    : null;
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    endX: number;
    endY: number;
    add: boolean;
    pointer: number;
  } | null>(null);
  const rect = marquee
    ? {
        x: Math.min(marquee.x, marquee.endX),
        y: Math.min(marquee.y, marquee.endY),
        w: Math.abs(marquee.x - marquee.endX),
        h: Math.abs(marquee.y - marquee.endY),
      }
    : null;
  const selectedTable = items.find(
    (i) =>
      i.kind === "table" &&
      (edit?.selected.includes(i.id) || tableControls?.cell?.id === i.id),
  );
  const tableBounds = selectedTable ? outerBox(selectedTable) : null;
  const scrollTable =
    !!tableBounds &&
    (tableBounds.x + tableBounds.w > doc.width + 0.5 ||
      tableBounds.y + tableBounds.h > doc.height + 0.5);
  useLayoutEffect(() => {
    if (!scrollTable) board.current?.scrollTo(0, 0);
  }, [scrollTable, slide.id]);
  function point(e: React.PointerEvent) {
    const pt = slidePoint(
      e.clientX,
      e.clientY,
      board.current!.getBoundingClientRect(),
      doc.width,
      doc.height,
    );
    return {
      x: pt.x + (board.current?.scrollLeft ?? 0),
      y: pt.y + (board.current?.scrollTop ?? 0),
    };
  }

  const visitedClocks = React.useMemo(() => new Set<string>(), [applications?.session, doc.id]);
  useLayoutEffect(() => {
    if (!applications || uncovered === undefined) return;
    for (const it of items) {
      if (it.app && clockRevisions.has(it.app.rev) && visible(it)) visitedClocks.add(it.id);
    }
  });
  const retained = applications && uncovered !== undefined && visitedClocks.size
    ? doc.slides.flatMap(owner => owner.items.filter(it => !byId.has(it.id) && visitedClocks.has(it.id) &&
        it.app && clockRevisions.has(it.app.rev)))
    : [];
  const mounted = retained.length ? [...items, ...retained] : items;
  const z = new Map(items.map((it, index) => [it.id, index + 1]));
  const containsApp = mounted.some((it) => !!it.app);
  const paint = containsApp
    ? [...mounted].sort((a, b) => a.id.localeCompare(b.id))
    : mounted;
  const menus = contextControls ?? edit;
  const suppressed = useRef(0);
  function openAt(target: Element, x: number, y: number) {
    if (
      !menus ||
      target.closest(
        "textarea,input,select,[contenteditable=true],video,audio,iframe,.app-running,.camera-tools,.local-playback,.media-tools",
      )
    )
      return false;
    const owner = target.closest<HTMLElement>("[data-item],[data-concealed],[data-quick-for]");
    const id =
      owner?.dataset.item ??
      owner?.dataset.concealed ??
      owner?.dataset.quickFor ??
      (target.closest(".transform-frame") ? edit?.selected[0] : undefined);
    cancel();
    if (id) menus.menu(id, x, y);
    else {
      menus.clear();
      menus.pasteMenu?.(x, y);
    }
    return true;
  }
  const touchMenu = useTouchMenu((target, x, y) => {
    if (drag.current?.started || turning.current || endpoint.current) return;
    if (openAt(target, x, y)) suppressed.current = performance.now() + 1200;
  }, [doc.id, slide.id, !!edit, !!boardInput, step].join(":"));
  // Chromium may also emit a native contextmenu for a long touch.
  // Never reinterpret a teaching control's touch as a secondary click.
  function controlTouchContext(e: React.MouseEvent) {
    return "pointerType" in e.nativeEvent &&
      e.nativeEvent.pointerType === "touch" &&
      excludesTouchMenu(e.target as Element);
  }
  function capture(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    // A guest frame may receive mouse-up despite Chromium pointer capture,
    // especially when a snap moves the frame beneath a stationary pointer.
    board.current?.setAttribute("data-geometry-gesture", "");
  }
  // A transient WebView blur is not a pointer cancellation. The owning
  // surface can keep capture through a focus change on macOS.
  const unfocused = useRef(false);
  const pendingRelease = useRef<AbortController | null>(null);
  function resume() {
    unfocused.current = false;
  }
  function cancel() {
    pendingRelease.current?.abort();
    pendingRelease.current = null;
    resume();
    board.current?.removeAttribute("data-geometry-gesture");
    projected.current = null;
    endpoint.current = null;
    turning.current = null;
    drag.current = null;
    setPreview(new Map());
    setGuides({});
    setMarquee(null);
  }
  useLayoutEffect(() => {
    cancel();
    completed.current = null;
    requestAxis(undefined);
    const blur = () => {
      if (!board.current?.hasAttribute("data-geometry-gesture")) return;
      unfocused.current = true;
    };
    const detach = edit ? window.folioDesktop?.onOtherWindowFocus?.(cancel) : undefined;
    window.addEventListener("blur", blur);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      pendingRelease.current?.abort();
      detach?.();
      resume();
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [doc.id, slide.id, !!edit, !!boardInput, step]);
  // Only one pointer owns a geometry gesture. A second finger or a
  // cancelled unrelated pointer must not commit or discard that gesture.
  function canStart(e: React.PointerEvent) {
    return e.button === 0 &&
      (e.pointerType !== "touch" || e.isPrimary) &&
      !drag.current && !turning.current && !endpoint.current && !marquee;
  }
  function ownsPointer(id: number) {
    return drag.current?.pointer === id || turning.current?.pointer === id ||
      endpoint.current?.pointer === id || marquee?.pointer === id;
  }
  function down(e: React.PointerEvent, it: Item, grip?: Grip) {
    if (!edit || !canStart(e)) return;
    const previous = completed.current;
    completed.current = null;
    if (edit.editing === it.id) {
      // A drag on a grip is explicit even while the text caret is active.
      if (!(e.currentTarget as HTMLElement).closest(".transform-frame")) return;
      edit.setEditing(null);
    }
    e.stopPropagation();
    const multi = !grip && (e.shiftKey || e.ctrlKey || e.metaKey);
    const already = edit.selected.includes(it.id);
    const parts = already
      ? picked
      : items.filter(
          (i) => i.id === it.id || (!!it.group && i.group === it.group),
        );
    if (multi || parts.some((i) => i.locked || suppressedData.has(i.id) || i.id === applications?.max) ||
        (revealed !== undefined && !canTransformSelection(parts, revealed, step))) {
      if (multi || !already) edit.select(it.id, multi);
      return;
    }
    // At an overlap the same physical endpoint can now hit a different
    // object. Keep the existing selection until a real click or drag.
    const replay = previous && e.pointerType === "mouse" &&
      e.timeStamp - previous.time <= 500 &&
      Math.hypot(e.clientX - previous.end.x, e.clientY - previous.end.y) <= 3 &&
      previous.ids.size === picked.length && picked.every(i => previous.ids.has(i.id))
      ? { origin: previous.start, down: e.timeStamp, select: already ? undefined : it.id }
      : undefined;
    if (!already && !replay) edit.select(it.id, false);
    if (grip) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    }
    const surface = board.current!;
    const rect = surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Preserve click and double-click targeting on the actual item.
    capture(e);
    const ids = new Set(parts.map(i => i.id));
    drag.current = {
      parts, grip, pointer: e.pointerId, start: {x:e.clientX,y:e.clientY}, started: false,
      replay,
      scale: {x:rect.width/doc.width,y:rect.height/doc.height},
      others: items.filter(i=>!ids.has(i.id)&&visible(i)).map(outerBox),
      travel: {x:0,y:0},
    };
  }
  function calculate(e: React.PointerEvent) {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== e.pointerId || !board.current) return;
    const { parts, grip, start, travel, others } = gesture;
    const scale = gesture.scale.x;
    // A selected object may change the sidebar or the surface's scroll offset.
    // Only physical pointer travel counts, never layout motion underneath it.
    const dx=e.clientX-start.x, dy=e.clientY-start.y;
    if (!gesture.started) {
      if (Math.hypot(dx, dy) <= 3) return;
      // Only an immediate, single hop back to the last contact origin
      // matches. Any intermediate travel makes this a real second drag,
      // even when a fast return was delivered as one coalesced event.
      const replay = gesture.replay;
      if (replay && e.timeStamp - replay.down <= 100) {
        const nearOrigin = (p: PointerEvent) =>
          Math.hypot(p.clientX - replay.origin.x, p.clientY - replay.origin.y) <= 2;
        if (nearOrigin(e.nativeEvent) &&
            !e.nativeEvent.getCoalescedEvents?.().some(p =>
              !nearOrigin(p) && Math.hypot(p.clientX - start.x, p.clientY - start.y) > 3)) {
          replay.ignored = true;
          return;
        }
      }
      if (replay?.select) edit?.select(replay.select, false);
      gesture.started = true;
    }
    gesture.last = { x: e.clientX, y: e.clientY };
    const delta = {x:dx/scale,y:dy/gesture.scale.y};
    const snap = edit?.snap && !e.altKey;
    // Do not attract a departing edge back to its starting guide, or
    // introduce drift on a stationary axis. Re-enable it on the return trip.
    travel.x = Math.max(travel.x, Math.abs(dx));
    travel.y = Math.max(travel.y, Math.abs(dy));
    if (grip) {
      const resized = resizeSelection(
        parts,
        grip,
        delta,
        snap
          ? {
              width: doc.width,
              height: doc.height,
              others,
              tolerance: 6 / scale,
              travel: Math.hypot(travel.x, travel.y) / scale,
            }
          : undefined,
      );
      if (
        grip.length !== 1 ||
        parts.length !== 1 ||
        parts[0].kind !== "image" ||
        parts[0].pdfAsset
      )
        return resized;
      const it = parts[0],
        image = board.current.querySelector<HTMLImageElement>(
          '[data-item="' + CSS.escape(it.id) + '"] .image-frame img',
        );
      if (!image?.naturalWidth) return { changes: new Map(), guides: {} };
      const [hx, hy] = grips[grip],
        before = gripPoint(it, hx, hy),
        next = gripPoint({ ...it, ...resized.changes.get(it.id) }, hx, hy);
      const patch = sideCrop(
        it,
        grip,
        next.x - before.x,
        next.y - before.y,
        image.naturalWidth,
        image.naturalHeight,
      );
      const actual = gripPoint({ ...it, ...patch }, hx, hy);
      for (const axis of ["x", "y"] as const)
        if (Math.abs(actual[axis] - next[axis]) > 0.01)
          delete resized.guides[axis];
      return { changes: new Map([[it.id, patch]]), guides: resized.guides };
    }
    const guides: Guides = {};
    if (snap) {
      const box = bounds(parts);
      for (const axis of ["x", "y"] as const) {
        if (travel[axis] <= 6 || delta[axis] === 0) continue;
        const dim = axis === "x" ? "w" : "h",
          across = axis === "x" ? "y" : "x",
          span = axis === "x" ? "h" : "w",
          start = box[across] + delta[across];
        const project = (b: Box) => ({ start: b[axis], size: b[dim] });
        const neighbors = others.filter(
          (o) => o[across] < start + box[span] && o[across] + o[span] > start,
        );
        const extent = axis === "x" ? doc.width : doc.height;
        const match = snapAxis(
          box[axis] + delta[axis],
          box[dim],
          extent,
          others.map(project),
          6 / scale,
          false,
          neighbors.map(project),
          Math.min(doc.width, doc.height) * 0.05,
        );
        if (match) {
          const correction = magnet(match.delta, 6 / scale, match.opposite, travel[axis] / scale);
          delta[axis] += correction;
          if (correction !== match.delta) continue;
          guides[axis] = match.line;
          if (match.gaps)
            (guides.gaps ??= []).push(
              ...match.gaps.map(([a, b]) => ({
                axis,
                a,
                b,
                at: start + box[span] / 2,
              })),
            );
        }
      }
    }
    const shift = limitTranslation(parts, delta.x, delta.y);
    for (const axis of ["x", "y"] as const)
      if (shift[axis] !== delta[axis]) delete guides[axis];
    const changes: Changes = new Map(
      parts.map((it) => [it.id, { x: it.x + shift.x, y: it.y + shift.y }]),
    );
    return { changes, guides };
  }
  function projection(e: React.PointerEvent): {changes: Changes; guides: Guides} | undefined {
    const handle = turning.current ?? endpoint.current;
    if (handle && !projected.current && Math.hypot(e.clientX-handle.start.x,e.clientY-handle.start.y) <=
      (e.pointerType === "touch" ? 6 : 3)) return;
    if (turning.current?.pointer === e.pointerId) {
      const t = turning.current, p = point(e);
      const angle = Math.atan2(p.y - t.cy, p.x - t.cx);
      const rotation=rotateSelection(t.parts, ((angle-t.angle)*180)/Math.PI,
        !!edit?.snap && !e.altKey);
      return {changes: Math.abs(rotation.delta)>1e-6?rotation.changes:new Map(), guides:{}};
    }
    if (endpoint.current?.pointer === e.pointerId) {
      const { item, n } = endpoint.current;
      return {changes: new Map([[item.id, dragEnd(item,n,point(e),items.filter(visible))]]),guides:{}};
    }
    return calculate(e);
  }
  function motion(e: React.PointerEvent) {
    // A hover from a second input device is not part of a held drag.
    if (!(e.buttons & 1)) return;
    if (marquee) {
      if (marquee.pointer !== e.pointerId) return;
      const p = point(e);
      setMarquee({ ...marquee, endX: p.x, endY: p.y });
      return;
    }
    const next = projection(e);
    if (next) {
      projected.current = next.changes;
      setPreview(next.changes);
      setGuides(next.guides);
    }
  }
  function finish(e: Pick<PointerEvent, "pointerId" | "timeStamp">) {
    if (unfocused.current && !document.hasFocus() && ownsPointer(e.pointerId)) return cancel();
    if (rect && marquee && edit) {
      if (marquee.pointer !== e.pointerId) return;
      board.current?.removeAttribute("data-geometry-gesture");
      if (rect.w + rect.h > 2)
        edit.selectMany(
          items
            .filter(
              (i) =>
                visible(i) && overlaps(rect, outerBox(i)),
            )
            .map((i) => i.id),
          marquee.add,
        );
      setMarquee(null);
    }

    if (!ownsPointer(e.pointerId) || marquee) return;
    if (drag.current?.replay && !drag.current.started) {
      const { ignored, select } = drag.current.replay;
      if (ignored) suppressed.current = performance.now() + 30;
      else if (select) edit?.select(select, false);
    }
    // Only motion with the primary button held can establish a change.
    // A board may report unrelated coordinates on lift, even in a later
    // mouse down/up pair after a touch. Commit the exact last projection
    // once, including group geometry, crop and snap. No motion means a tap.
    const changes = projected.current;
    const parts=drag.current?.parts??turning.current?.parts??(endpoint.current?[endpoint.current.item]:[]);
    if(changes && parts.some(it=>{
      const patch=changes.get(it.id);
      if(!patch)return false;
      const after=resolveLine({...it,...patch},byId);
      return (["x","y","w","h","rotation"] as const).some(k=>Math.abs(it[k]-after[k])>1e-7)
        || (endpoint.current && JSON.stringify(it.connection)!==JSON.stringify(after.connection));
    })) {
      const gesture = drag.current;
      if (gesture?.last) {
        completed.current = {
          start: gesture.start, end: gesture.last, time: e.timeStamp,
          ids: new Set(gesture.parts.map(it => it.id)),
        };
      }
      edit?.transform(changes);
      // Ignore only the synthetic click following this drag.
      suppressed.current=performance.now()+30;
    }
    cancel();
  }
  function lostCapture(e: React.PointerEvent) {
    const { pointerId, pointerType } = e;
    if (!ownsPointer(pointerId)) return;
    if (e.buttons !== 0 || !projected.current) return cancel();
    // Capture can end before pointerup, including outside the slide.
    // Keep the last held position until the matching release or cancellation.
    if (pendingRelease.current) return;
    const controller = new AbortController();
    pendingRelease.current = controller;
    const options = { capture: true, signal: controller.signal };
    const settle = (event: PointerEvent) => {
      if (event.pointerId !== pointerId || event.pointerType !== pointerType) return;
      if (event.type === "pointerup" && event.button === 0) finish(event);
      else cancel();
    };
    window.addEventListener("pointerup", settle, options);
    window.addEventListener("pointercancel", settle, options);
    window.addEventListener("pointerdown", settle, options);
    const frame = requestAnimationFrame(cancel);
    let timeout: number | undefined;
    if (pointerType === "mouse") {
      // On macOS an unpressed move can release capture a paint or more
      // before mouse-up. A hover must neither move the object nor commit it.
      window.addEventListener("pointermove", (event) => {
        if (event.pointerId !== pointerId || event.pointerType !== pointerType) return;
        if (event.buttons !== 0) return cancel();
        if (timeout !== undefined) return;
        cancelAnimationFrame(frame);
        timeout = window.setTimeout(cancel, 250);
      }, options);
    }
    controller.signal.addEventListener("abort", () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    });
  }
  return (
    <div
      {...touchMenu}
      onPointerDownCapture={(e) => {
        if (e.isPrimary && (unfocused.current || ownsPointer(e.pointerId))) cancel();
        if (e.pointerType === "touch" && !e.isPrimary) return;
        if (
          e.button === 0 &&
          e.ctrlKey &&
          openAt(e.target as Element, e.clientX, e.clientY)
        ) {
          e.preventDefault();
          e.stopPropagation();
          suppressed.current = performance.now() + 900;
          return;
        }
        suppressed.current = 0;
        touchMenu.onPointerDownCapture(e);
        if (
          !edit &&
          (tableControls?.cell || shapeEditing?.selected) &&
          !(e.target as Element).closest(
            ".table-object,.context-menu,[data-kind=shape]",
          )
        ) {
          const active = document.activeElement;
          if (
            active instanceof HTMLTextAreaElement &&
            active.closest(".table-object")
          )
            active.blur();
          tableControls?.clear();
        }
      }}
      ref={board}
      tabIndex={edit ? -1 : undefined}
      className={"slide-surface" + (scrollTable ? " scroll-table" : "")}
      style={{
        width: doc.width,
        height: doc.height,
        background: slide.bg,
        touchAction: edit && !scrollTable ? "none" : undefined,
      }}
      onPointerDown={(e) => {
        if (
          !edit ||
          !canStart(e) ||
          !(
            e.target === e.currentTarget ||
            (e.target as Element).classList.contains("slide-backdrop")
          )
        )
          return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        const add = e.shiftKey || e.ctrlKey || e.metaKey;
        if (!add) edit.clear();
        const pt = point(e);
        capture(e);
        setMarquee({ ...pt, endX: pt.x, endY: pt.y, add, pointer: e.pointerId });
      }}
      onClickCapture={(e) => {
        if (performance.now() < suppressed.current || e.ctrlKey) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onContextMenu={(e) => {
        if (controlTouchContext(e) || drag.current?.started) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (openAt(e.target as Element, e.clientX, e.clientY)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onPointerMove={motion}
      onPointerUpCapture={(e) => {
        touchMenu.onPointerUpCapture(e);
        // Finalize before an inner control can consume the release. The
        // subsequent implicit lostpointercapture must find no open gesture.
        if (ownsPointer(e.pointerId)) finish(e);
      }}
      onPointerCancelCapture={(e) => {
        touchMenu.onPointerCancelCapture(e);
        if (ownsPointer(e.pointerId)) cancel();
      }}
      onLostPointerCapture={lostCapture}
    >
      {slide.bgAsset && (
        <img
          className="slide-backdrop"
          alt=""
          draggable={false}
          src={doc.media[slide.bgAsset]}
        />
      )}
      {paint
        .filter(
          (it) =>
            !it.hidden ||
            (it.kind === "app" && applications) ||
            (it.kind === "camera" && camera),
        )
        .map((original) => {
          const offSlide = !byId.has(original.id);
          const it = drawn.get(original.id) ?? original;
          if(!sourceVisible(it))return null;
          const selected = !!edit?.selected.includes(it.id);
          if (concealed(it)) {
            const batch = targets.get(it.id);
            if (!batch) return null;
            const box = bounds(batch.map(obj => drawn.get(obj.id)!));
            const label = batch.length > 1 ? "Gruppe aufdecken" : "Element aufdecken";
            const center = (n: number) =>
              "clamp(calc(22 * var(--screen-pixel,1px)), " + n +
              "px, calc(100% - 22 * var(--screen-pixel,1px)))";
            return (
              <button
                key={it.id}
                type="button"
                className="reveal-eye"
                data-concealed={it.id}
                data-cover-count={batch.length}
                aria-label={label}
                title={label}
                disabled={!uncover || !!boardInput}
                style={{
                  left: center(box.x + box.w / 2),
                  top: center(box.y + box.h / 2),
                  zIndex: items.length + (z.get(it.id) ?? 1),
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!e.ctrlKey) uncover?.(it.id);
                }}
              >
                <Eye aria-hidden />
              </button>
            );
          }
          return (
            <div
              key={it.id}
              tabIndex={edit ? 0 : undefined}
              onFocus={(e) => {
                if (
                  edit &&
                  e.target === e.currentTarget &&
                  e.currentTarget.matches(":focus-visible") &&
                  !edit.selected.includes(it.id)
                )
                  edit.select(it.id, false);
              }}
              data-item={offSlide ? undefined : it.id}
              data-kind={offSlide ? undefined : it.kind}
              data-cover={it.cover || undefined}
              data-line={isLine(it) || undefined}
              className={
                "element" +
                (selected ? " selected" : "") +
                (edit && !it.locked ? " movable" : "")
              }
              style={{
                display:
                  offSlide || it.hidden || (step !== undefined && (it.reveal ?? 0) > step)
                    ? "none"
                    : undefined,
                mixBlendMode: it.ink?.tool === "marker" ? "darken" : undefined,
                zIndex: containsApp ? z.get(it.id) : undefined,
                left: it.x,
                top: it.y,
                width: it.w,
                height: it.h,
                transform: `rotate(${it.rotation}deg)`,
                ...(it.id === applications?.max
                  ? {
                      zIndex: items.length + 1,
                      left: 0,
                      top: 0,
                      width: doc.width,
                      height: doc.height,
                      transform: "none",
                    }
                  : {}),
                touchAction: edit ? "none" : undefined,
              }}
              onPointerDown={(e) => {
                if ((e.target as Element).closest("button,input,textarea,select,video,audio,iframe,.app-viewport,.camera-tools,.local-playback"))
                  return;
                if (
                  shapeEditing?.id === it.id &&
                  (e.target as Element).closest("[contenteditable=true]")
                )
                  return;
                if (
                  e.button === 0 &&
                  !e.ctrlKey &&
                  !edit &&
                  !boardInput &&
                  it.kind === "shape" &&
                  !it.locked &&
                  !(e.target as Element).closest("button")
                )
                  shapeEditing?.select(it.id);
                down(e, it);
              }}
              onDoubleClick={(e) => {
                if (it.chart && !it.chart.life && !it.locked && !boardInput)
                  onChartEdit?.(
                    it.id,
                    document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest("[data-field]")
                      ?.getAttribute("data-field") ?? undefined,
                  );
                if (edit && it.kind === "text" && !it.locked)
                  edit.setEditing(it.id);
                if (
                  shapeEditing &&
                  !boardInput &&
                  (it.kind === "shape" || it.kind === "text") &&
                  !it.locked
                )
                  shapeEditing.start(it.id);
              }}
            >
              <div
                className="element-body"
                style={{
                  opacity:
                    selected && opacityPreview != null
                      ? opacityPreview
                      : it.opacity,
                }}
              >
                {it.kind === "text" ? (
                  <TextBody
                    it={it}
                    editorMarks={editorMarks}
                    editing={(edit?.editing ?? shapeEditing?.id) === it.id}
                    onInput={(html) =>
                      (edit?.text ?? shapeEditing?.input)?.(it.id, html)
                    }
                    onFinish={() => {
                      if (edit?.editing === it.id) edit.setEditing(null);
                      else if (shapeEditing?.id === it.id)
                        shapeEditing.finish();
                    }}
                  />
                ) : it.workshop&&["key","living"].includes(it.workshop.mode)?(
                  <Dock it={it} whole={!!edit?.selected.includes(it.id)&&edit.selected.length>1} act={edit?.livingAction} save={edit&&!boardInput&&!it.locked&&visible(it)?workshop=>edit.transform(new Map([[it.id,{workshop}]])):undefined}/>
                ) : it.workshop ? (
                  <CardBoard shown={revealed} reveal={boardInput?undefined:uncover} key={doc.id+":"+slide.id+":"+it.id} it={it} save={edit&&!boardInput&&!it.locked&&visible(it)?workshop=>edit.transform(new Map([[it.id,{workshop}]])):undefined}/>
                ) : it.kind==="valueSquare"&&it.valueSquare?(
                  <ValueSquareWidget requested={axisRequest?.board===it.id?axisRequest:undefined} key={doc.id+":"+slide.id+":"+applications?.session+":"+it.id} it={it} controls={visible(it)&&!boardInput?valueControls:undefined}/>
                ):it.kind==="valueLegend"?(
                  <ValueLegendWidget requestAxis={it.valueSource && items.some(obj=>obj.id===it.valueSource&&visible(obj)) ? requestAxis : undefined} key={doc.id+":"+slide.id+":"+it.id} it={it} board={valueSource(doc,it)} controls={visible(it)&&!boardInput?valueControls:undefined}/>
                ) : it.chart?.life?(
                  <LifeLines shown={revealed} reveal={boardInput?undefined:uncover} it={it} save={edit&&!boardInput&&!it.locked&&visible(it)?chart=>edit.transform(new Map([[it.id,{chart}]])):undefined}/>
                ) : it.kind === "chart" ? (
                  <ChartArt it={it} palette={doc.design?.palette} />
                ) : it.kind === "table" ? (
                  <TableElement
                    editorMarks={editorMarks}
                    beyondSlide={outsideSlide(it, doc.width, doc.height)}
                    palette={doc.design?.palette}
                    selected={
                      edit
                        ? selected && edit.selected.length === 1
                        : tableControls?.cell?.id === it.id
                    }
                    it={it}
                    controls={boardInput ? undefined : tableControls}
                  />
                ) : it.kind === "image" ? (
                  <ImageFrame
                    it={it}
                    src={doc.media[it.asset!]}
                    editable={!!edit && !boardInput}
                    commit={(values) =>
                      edit?.transform(new Map([[it.id, values]]))
                    }
                  />
                ) : (it.kind === "audio" || it.kind === "video") && it.app ? (
                  <LocalPlayback
                    key={applications?.session}
                    it={it}
                    active={
                      !!applications && visible(it) && !applications.blanked
                    }
                  />
                ) : it.kind === "camera" ? (
                  <DocumentCamera
                    visible={visible(it)}
                    memory={camera?.stills}
                    id={it.id}
                    key={camera?.session}
                    adopt={
                      camera
                        ? (data, view, aspect) =>
                            camera.adopt(it, data, view, aspect)
                        : undefined
                    }
                  />
                ) : it.kind === "app" && it.app ? (
                  <Application
                    key={applications?.session}
                    viewport={it.proportional ? it.appViewport : undefined}
                    refData={it.app}
                    phasePlan={it.phasePlan}
                    interactive={!!applications && (visible(it) || (offSlide && !it.hidden && !concealed(it)))}
                    generation={applications?.generation[it.id] ?? 0}
                  />
                ) : it.kind === "ink" && it.ink ? (
                  <svg
                    viewBox={`0 0 ${it.ink.width} ${it.ink.height}`}
                    preserveAspectRatio="none"
                    aria-label={
                      it.ink.tool === "marker" ? "Markierung" : "Stiftstrich"
                    }
                  >
                    <path
                      d={linePath(it.ink.points)}
                      fill="none"
                      stroke={inkColor(it.color, it.ink.tool === "marker")}
                      strokeOpacity={it.ink.tool === "marker" ? 0.7 : 1}
                      strokeWidth={it.strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pointerEvents={edit ? "visibleStroke" : "none"}
                    />
                  </svg>
                ) : it.kind === "shape" ? (
                  <>
                    <ShapeArt it={it} />
                    {(it.html || shapeEditing?.id === it.id) && (
                      <ShapeLabel
                        it={it}
                        editing={shapeEditing?.id === it.id}
                        editorMarks={editorMarks}
                        controls={shapeEditing}
                      />
                    )}
                  </>
                ) : it.wallClock ? (
                  <WallClock it={it} />
                ) : (
                  <Countdown
                    it={it}
                    clock={clocks[it.id]}
                    operate={
                      operate
                        ? (op, delta) => operate(it.id, op, delta)
                        : undefined
                    }
                  />
                )}
              </div>
              {it.link && onLink && !boardInput && (
                <button
                  className="slide-link"
                  title={
                    "Springen zu Folie " +
                    (doc.slides.findIndex((sl) => sl.id === it.link) + 1) +
                    " · " +
                    (doc.slides.find((sl) => sl.id === it.link)?.name ||
                      "Ohne Titel")
                  }
                  onPointerDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLink(it.link!);
                  }}
                >
                  <Link2 />
                </button>
              )}
              {(it.chart?.life || it.workshop || it.app || it.kind === "table" || it.kind==="valueSquare" || it.kind==="valueLegend" || (quickControls && it.kind === "camera")) &&
                edit &&
                (applications?.tools || quickControls) && (
                  <button
                    className="app-grip"
                    style={
                      it.chart?.life||it.workshop||it.kind==="valueSquare"||it.kind==="valueLegend"
                        ? {left:"auto",top:0,right:0}
                        : it.kind==="table" ? tableGrip(original,screenScale,doc.height,quickControls,selected,items) : undefined
                    }
                    title={
                      "Auswählen oder verschieben · " +
                      (it.app?.name ?? it.workshop?.title ?? (it.chart?.life?"Lebenslinien":undefined) ?? (it.kind === "camera" ? "Dokumentenkamera" : it.kind==="valueSquare"?(it.valueSquare?.triangle?"Nachhaltigkeitsdreieck":"Wertequadrat"):it.kind==="valueLegend"?"Legende":"Tabelle"))
                    }
                    onPointerDown={(e) => down(e, it)}
                  >
                    ⠿
                  </button>
                )}
              {editorMarks && uncovered === undefined && it.cover && (
                <EyeOff
                  className="cover-mark"
                  aria-label="Zu Beginn verdeckt"
                />
              )}
              {selected && it.locked && <LockKeyhole className="lock-mark" />}
            </div>
          );
        })}
      {items.filter(it=>it.connection?.ends[1].mark&&visible(it)).map(it=><Marker key={"mark-"+it.id} edge={it} target={byId.get(it.connection!.ends[1].target!)!}/>)}
      {aiming&&edit?.bindPoint&&!boardInput&&visible(aiming)&&<Aim key={aiming.id} source={aiming} items={items.filter(visible)} point={point} finish={edit.bindPoint}/>}
      {relationPreview&&<svg className="relation-drag-preview" viewBox={`0 0 ${doc.width} ${doc.height}`} aria-hidden><defs><marker id="relation-drag-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#39734b"/></marker></defs><line x1={relationPreview.from.x} y1={relationPreview.from.y} x2={relationPreview.to.x} y2={relationPreview.to.y} stroke={relationPreview.target?"#39734b":"#64748b"} strokeWidth={3} strokeDasharray={relationPreview.target?undefined:"7 5"} markerEnd="url(#relation-drag-arrow)"/></svg>}
      {extendRelationNode&&edit&&!boardInput&&paint.filter(visible).filter(obj=>relationCard(obj,items)||(edit.selected.length===1&&edit.selected.includes(obj.id)&&canStartRelation(obj,items))).map(obj=>{
        const box=outerBox(drawn.get(obj.id)!);
        return <button key={"relation-"+obj.id} type="button" className="relation-extend"
          data-relation-for={obj.id}
          aria-label="Weitere Karte mit Pfeil anfügen" title="Antippen: neue Karte · Ziehen: vorhandene Karte verbinden"
          style={{left:"clamp(calc(22 * var(--screen-pixel,1px)), calc("+ (box.x+box.w)+"px - 22 * var(--screen-pixel,1px)), calc(100% - 22 * var(--screen-pixel,1px)))",
            top:"clamp(calc(22 * var(--screen-pixel,1px)), calc("+box.y+"px + 22 * var(--screen-pixel,1px)), calc(100% - 22 * var(--screen-pixel,1px)))"}}
          onPointerDown={e=>{e.stopPropagation();if(!connectRelationNodes||e.button!==0||!e.isPrimary)return;relationSkip.current=0;relationDrag.current={id:obj.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,start:point(e),moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
          onPointerMove={e=>{const drag=relationDrag.current;if(!drag||drag.pointer!==e.pointerId)return;e.stopPropagation();if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;drag.moved=true;const owner=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-item]");const target=items.find(i=>i.id===owner?.dataset.item&&i.id!==obj.id&&visible(i)&&canStartRelation(i,items));setRelationPreview({from:drag.start,to:point(e),target:target?.id});}}
          onPointerUp={e=>{const drag=relationDrag.current;if(!drag||drag.pointer!==e.pointerId)return;e.stopPropagation();relationDrag.current=null;setRelationPreview(null);if(!drag.moved)return;relationSkip.current=performance.now()+800;const owner=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-item]");const target=items.find(i=>i.id===owner?.dataset.item&&i.id!==obj.id&&visible(i)&&canStartRelation(i,items));if(target)connectRelationNodes?.(obj.id,target.id);}}
          onPointerCancel={e=>{if(relationDrag.current?.pointer===e.pointerId){relationDrag.current=null;relationSkip.current=performance.now()+800;setRelationPreview(null);}}} onLostPointerCapture={e=>{if(relationDrag.current?.pointer===e.pointerId){relationDrag.current=null;relationSkip.current=performance.now()+800;setRelationPreview(null);}}} onDoubleClick={e=>e.stopPropagation()}
          onClick={e=>{e.stopPropagation();if(e.detail!==0&&performance.now()<relationSkip.current)return;extendRelationNode(obj.id);}}><Plus aria-hidden/></button>;
      })}
      {edit && menus && !boardInput && !applications?.max &&
        paint.filter(obj=>visible(obj) && ((quickControls && obj.kind!=="ink") || edit.selected[0]===obj.id)).map((obj) => {
          const it = drawn.get(obj.id)!;
          const box = outerBox(it);
          const inset = (n: number) =>
            "clamp(calc(22 * var(--screen-pixel,1px)), calc(" + n +
            "px - 24 * var(--screen-pixel,1px)), calc(100% - 22 * var(--screen-pixel,1px)))";
          let quickLeft=inset(box.x+box.w),quickTop=inset(box.y+box.h);
          if(isLine(it))quickTop="clamp(calc(22 * var(--screen-pixel,1px)), calc("+ (box.y + box.h) +"px + 24 * var(--screen-pixel,1px)), calc(100% - 22 * var(--screen-pixel,1px)))";
          // Keep the entire hit area outside interactive content. Reserve
          // extra room for the eight handles and for table insertion points.
          const k=Math.max(.01,valueControls?.screenScale??1);
          const gap=(it.kind==="table"?68:edit.selected.includes(it.id)?48:27)/k;
          const pad=24/k;
          const right=box.x+box.w, bottom=box.y+box.h;
          if(it.kind==="valueSquare" && (right+gap+pad>doc.width || items.some(other=>other.valueSource===it.id && visible(other) && other.x < right+gap+pad && other.x+other.w > right))) {
            // Reserve a corner inside the board rather than spilling onto
            // the neighbouring scrollable legend at narrow window sizes.
            quickLeft=Math.min(doc.width-pad,Math.max(pad,right-3*pad))+"px";
            quickTop=Math.min(doc.height-pad,Math.max(pad,bottom-pad))+"px";
          }
          else if(right+gap+pad<=doc.width) quickLeft=right+gap+"px";
          else if(bottom+gap+pad<=doc.height)quickTop=bottom+gap+"px";
          else if(box.x>=gap+pad)quickLeft=box.x-gap+"px";
          else if(box.y>=gap+pad)quickTop=box.y-gap+"px";
          else if(it.workshop || it.app || it.kind==="camera" || it.kind==="valueSquare" || it.kind==="valueLegend"){
            quickTop=Math.max(pad,box.y+pad)+"px";
            quickLeft=(it.workshop || it.kind==="valueSquare" || it.kind==="valueLegend" ? right-3*pad : box.x+4*pad)+"px";
          }
          // A bound arrow ends inside its card's hit area. Keep the action
          // button beside the span, clear of both cards and the selection grips.
          if (isLine(it) && it.connection?.ends.some(e => e.target)) {
            const cards = it.connection.ends.flatMap(({ target }) => {
              const card = target && drawn.get(target);
              return card ? [outerBox(card)] : [];
            });
            const x = box.x + box.w / 2, y = box.y + box.h / 2;
            const bend=it.connection.route==="curve"?Math.min(96,Math.hypot(box.w,box.h)*.23)+pad:0;
            const horizontal = [[x, bottom + gap+bend], [x, box.y - gap-bend]];
            const vertical = [[right + gap+bend, y], [box.x - gap-bend, y]];
            const choices = box.w >= box.h ? horizontal.concat(vertical) : vertical.concat(horizontal);
            const spot = choices.find(([cx, cy]) =>
              cx >= pad && cx <= doc.width - pad && cy >= pad && cy <= doc.height - pad &&
              cards.every(c => cx + pad <= c.x || cx - pad >= c.x + c.w ||
                cy + pad <= c.y || cy - pad >= c.y + c.h));
            if (spot) {
              quickLeft = spot[0] + "px";
              quickTop = spot[1] + "px";
            }
          }
          return (
            <button
              key={"quick-" + it.id}
              type="button"
              className="object-quick"
              data-quick-for={it.id}
              aria-label="Elementaktionen öffnen"
              title="Elementaktionen öffnen"
              style={{left:quickLeft,top:quickTop}}
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                menus.menu(it.id, r.left + r.width / 2, r.top + r.height / 2, true);
              }}
            >
              <Plus aria-hidden />
            </button>
          );
        })}
      {frame &&
        edit &&
        !boardInput &&
        !picked.some((i) => i.locked || i.id === applications?.max) && (
          <div
            className="transform-frame"
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!controlTouchContext(e))
                edit.menu(picked[0].id, e.clientX, e.clientY);
            }}
            style={{
              left: frame.x,
              top: frame.y,
              width: frame.w,
              height: frame.h,
              transform: "rotate(" + frame.rotation + "deg)",
            }}
          >
            {["top", "right", "bottom", "left"].map((edge) => (
              <button
                key={edge}
                type="button"
                tabIndex={-1}
                aria-label="Auswahl verschieben"
                className={"frame-edge " + edge}
                onPointerDown={(e) => down(e, picked[0])}
              />
            ))}
            {!(
              picked.length === 1 &&
              isLine(picked[0]) &&
              picked[0].connection?.ends.some((e) => e.target)
            ) && (
              <button
                className={"turn-grip" + (frame.y < 45 ? " inset" : "")}
                aria-label="Auswahl drehen"
                title="Ziehen zum Drehen · Alt ohne Einrasten"
                onPointerDown={(e) => {
                  if (!canStart(e)) return;
                  e.stopPropagation();
                  e.preventDefault();
                  e.currentTarget.focus({ preventScroll: true });
                  capture(e);
                  const f = selectionFrame(picked),
                    cx = f.x + f.w / 2,
                    cy = f.y + f.h / 2,
                    p = point(e);
                  turning.current = {
                    start: {x:e.clientX,y:e.clientY},
                    pointer: e.pointerId,
                    parts: picked,
                    cx,
                    cy,
                    angle: Math.atan2(p.y - cy, p.x - cx),
                  };
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.stopPropagation();
                    e.preventDefault();
                    edit.transform(
                      rotateSelection(
                        picked,
                        (e.key === "ArrowLeft" ? -1 : 1) * (e.altKey ? 1 : 15),
                        false,
                      ).changes,
                    );
                  }
                }}
              >
                <RotateCw />
              </button>
            )}
            {picked.length === 1 &&
              isLine(picked[0]) &&
              connector(drawn.get(picked[0].id)!).ends.map((end, n) => (
                <button
                  key={n}
                  className="line-endpoint"
                  data-endpoint={n}
                  title={
                    n === 0
                      ? "Linienanfang verschieben"
                      : "Linienende verschieben"
                  }
                  style={{
                    left: end.x * 100 + "%",
                    top:
                      "calc(" +
                      end.y * 100 +
                      "% - 10 * var(--screen-pixel,1px))",
                  }}
                  onPointerDown={(e) => {
                    if (!canStart(e)) return;
                    e.stopPropagation();
                    e.preventDefault();
                    capture(e);
                    endpoint.current = {
                      start: {x:e.clientX,y:e.clientY},
                      item: picked[0],
                      n: n as 0 | 1,
                      pointer: e.pointerId,
                    };
                  }}
                />
              ))}
            {(Object.keys(grips) as Grip[]).map((grip) => {
              const [hx, hy] = grips[grip];
              const label =
                (hx && hy ? "Proportional skalieren" : "Größe ändern") +
                " · " +
                {
                  nw: "oben links",
                  n: "oben",
                  ne: "oben rechts",
                  e: "rechts",
                  se: "unten rechts",
                  s: "unten",
                  sw: "unten links",
                  w: "links",
                }[grip];
              return (
                <button
                  key={grip}
                  className="resize"
                  data-grip={grip}
                  title={label}
                  aria-label={label}
                  style={{
                    left: (hx + 1) * 50 + "%",
                    top: (hy + 1) * 50 + "%",
                    cursor:
                      {
                        nw: "nwse",
                        ne: "nesw",
                        sw: "nesw",
                        se: "nwse",
                        n: "ns",
                        s: "ns",
                        w: "ew",
                        e: "ew",
                      }[grip] + "-resize",
                  }}
                  onPointerDown={(e) => down(e, picked[0], grip)}
                />
              );
            })}
          </div>
        )}
      {rect && (
        <div
          className="selection-rect"
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        />
      )}
      {boardInput && (
        <BoardInput
          key={slide.id + boardInput.tool}
          {...boardInput}
          items={items.filter(visible)}
        />
      )}
      {guides.gaps?.map(({ axis, at, a, b }, i) => (
        <span
          key={i}
          className={"space-guide " + axis}
          style={
            axis === "x"
              ? { left: a, top: at, width: b - a }
              : { left: at, top: a, height: b - a }
          }
        >
          <b>{Math.round(b - a)}</b>
        </span>
      ))}
      {guides.x != null && (
        <i className="guide vertical" style={{ left: guides.x }} />
      )}
      {guides.y != null && (
        <i className="guide horizontal" style={{ top: guides.y }} />
      )}
    </div>
  );
}
export function FittedSlide(props: React.ComponentProps<typeof SlideSurface>) {
  const { ref, scale } = useFit(props.doc.width, props.doc.height);
  return (
    <div ref={ref} className="fitted">
      <div
        className="scale-layer"
        style={{
          width: props.doc.width,
          height: props.doc.height,
          transform: `scale(${scale})`,
        }}
      >
        <SlideSurface {...props} />
      </div>
    </div>
  );
}
