import {markBox,validMark,type Mark} from "./references";
import type { Item, Doc } from "./model";
import { constrainGeometry } from "./geometry";
type Point = { x: number; y: number };
export type End = Point & { target?: string; anchor?: Point;mark?:Mark };
export type Connector = {
  ends: [End, End];
  route: "straight" | "elbow" | "curve";
  effect?: "+" | "−";
  head: "none" | "start" | "end" | "both";
};
export const isLine = (i: Item) =>
  i.kind === "shape" && (i.shape === "line" || i.shape === "arrow");
export function connector(it: Item): Connector {
  return (
    it.connection ?? {
      ends: [
        { x: 0.02, y: 0.5 },
        { x: 0.98, y: 0.5 },
      ],
      route: "straight",
      head: it.shape === "arrow" ? "end" : "none",
    }
  );
}
function rotate(x: number, y: number, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return {
    x: x * Math.cos(a) - y * Math.sin(a),
    y: x * Math.sin(a) + y * Math.cos(a),
  };
}
export function world(i: Item, p: Point) {
  const d = rotate((p.x - 0.5) * i.w, (p.y - 0.5) * i.h, i.rotation);
  return { x: i.x + i.w / 2 + d.x, y: i.y + i.h / 2 + d.y };
}
export function local(i: Item, p: Point) {
  const d = rotate(p.x - i.x - i.w / 2, p.y - i.y - i.h / 2, -i.rotation);
  return { x: 0.5 + d.x / i.w, y: 0.5 + d.y / i.h };
}
function reframe(it: Item, connection: Connector, pts: Point[]): Item {
  const [a, b] = pts,
    d = rotate(b.x - a.x, b.y - a.y, -it.rotation);
  const pad = Math.min(10000, Math.max(10, (it.strokeWidth ?? 4) * 3)),
    w = Math.abs(d.x) + 2 * pad,
    h = Math.abs(d.y) + 2 * pad;
  const next = {
    ...it,
    w,
    h,
    x: (a.x + b.x - w) / 2,
    y: (a.y + b.y - h) / 2,
    connection,
  };
  constrainGeometry(next, it);
  connection.ends.forEach((e, i) => Object.assign(e, local(next, pts[i])));
  return next;
}
export function dragEnd(it: Item, n: 0 | 1, p: Point, targets: Item[]): Item {
  const link = structuredClone(connector(it)),
    pts = link.ends.map((e) => world(it, e));
  let end: End = { x: 0, y: 0 };
  for (const target of [...targets].reverse()) {
    if (
      target.id === it.id ||
      isLine(target) ||
      target.hidden ||
      (it.global && !target.global)
    )
      continue;
    const a = local(target, p);
    if (a.x >= 0 && a.x <= 1 && a.y >= 0 && a.y <= 1) {
      end = { ...end, target: target.id, anchor: a };
      break;
    }
  }
  if(link.ends[1].mark)delete link.ends[1].mark;
  link.ends[n] = end;
  pts[n] = p;
  return reframe(it, link, pts);
}
export function resolveLine(it: Item, targets: Map<string, Item>) {
  if (!it.connection || !isLine(it)) return it;
  const link = structuredClone(it.connection);
  let changed = false;
  const pts = link.ends.map((end) => {
    const fallback = world(it, end);
    if (!end.target) return fallback;
    const target = targets.get(end.target);
    if (!target || isLine(target) || (it.global && !target.global)) {
      delete end.target;
      delete end.anchor;delete end.mark;
      changed = true;
      return fallback;
    }
    if(end.mark){
      const box=markBox(target,end.mark);
      if(!box)return fallback;
      end.anchor={x:box.x+box.w/2,y:box.y+box.h/2};
    }
    const point = world(target, end.anchor!);
    if (Math.hypot(point.x - fallback.x, point.y - fallback.y) > 1e-7)
      changed = true;
    return point;
  });
  return changed ? reframe(it, link, pts) : it;
}
export function syncLines(doc: Doc) {
  const global = doc.slides.flatMap((s) =>
    s.items.filter((it) => it.global && !isLine(it)),
  );
  for (const sl of doc.slides) {
    const hosts=new Set(sl.items.filter(i=>i.workshop?.mode==="living").map(i=>i.id));
    for(const obj of sl.items)if(obj.living&&(!hosts.has(obj.living)||obj.global)){
      delete obj.living;delete obj.statement;
    }
    if (!sl.items.some((it) => it.connection)) continue;
    const targets = new Map([...global, ...sl.items].map((i) => [i.id, i]));
    sl.items = sl.items.filter(it=>!it.connection?.ends[1].mark||it.connection.ends.every(e=>e.target&&targets.has(e.target))).map((it) => {
      if (it.connection && !isLine(it)) {
        delete it.connection;
        return it;
      }
      return resolveLine(it, targets);
    });
  }
}
export function remapEnds(
  it: Item,
  ids: Map<string, string>,
  external = false,
) {
  if(it.living){
    const owner=ids.get(it.living);
    if(owner)it.living=owner;
    else if(!external){delete it.living;delete it.statement;}
  }
  for (const e of it.connection?.ends ?? [])
    if (e.target) {
      const id = ids.get(e.target);
      if (id) e.target = id;
      else if (!external) {
        delete e.target;
        delete e.anchor;delete e.mark;
      }
    }
}
export function validConnection(c: Connector) {
  return (
    !!c &&
    ["straight", "elbow", "curve"].includes(c.route) &&
    (c.effect===undefined||c.effect==="+"||c.effect==="−") &&
    ["none", "start", "end", "both"].includes(c.head) &&
    Array.isArray(c.ends) &&
    c.ends.length === 2 &&
    c.ends.every(
      (e) =>
        e &&
        (e.mark===undefined||!!e.target&&validMark(e.mark))&&
        Number.isFinite(e.x) &&
        Number.isFinite(e.y) &&
        Math.abs(e.x) < 1e10 &&
        Math.abs(e.y) < 1e10 &&
        (e.target === undefined
          ? e.anchor === undefined
          : typeof e.target === "string" &&
            !!e.target &&
            !!e.anchor &&
            [e.anchor.x, e.anchor.y].every(
              (n) => Number.isFinite(n) && n >= 0 && n <= 1,
            )),
    )
  );
}
export function vertices(it: Item) {
  const link = connector(it),
    [a, b] = link.ends.map((p) => ({ x: p.x * it.w, y: p.y * it.h }));
  // Sample a quadratic arc once for the painted path, tips, print and preview.
  if(link.route==="curve"){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy));
    const bend=Math.min(90,len*.21);
    return Array.from({length:33},(_,n)=>{
      const t=n/32,k=4*t*(1-t)*bend/len;
      return {x:a.x+dx*t-dy*k,y:a.y+dy*t+dx*k};
    });
  }
  return link.route === "straight"
    ? [a, b]
    : [a, { x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, b];
}
export function effectPosition(it:Item){
  const pts=vertices(it);
  if(pts.length>4)return pts[6];
  const a=pts[0], b=pts[1];
  return {x:a.x+(b.x-a.x)*(pts.length>2?.4:.2),y:a.y+(b.y-a.y)*(pts.length>2?.4:.2)};
}
export function arrowTip(tip: Point, next: Point, width: number) {
  const theta = Math.atan2(next.y - tip.y, next.x - tip.x),
    d = Math.max(6, 3 * width);
  const side = (sign: number) => ({
    x: tip.x + d * Math.cos(theta + sign * 0.5),
    y: tip.y + d * Math.sin(theta + sign * 0.5),
  });
  return [side(-1), tip, side(1)];
}
