import { growText } from "./text-layout";
import { revealIds, canTransformSelection } from "./cover";
import { liveMark } from "./live-phase";
import { cleanLinks } from "./slide-transfer";
import { syncCharts } from "./chart";
import { syncStatistics } from "./statistics";
import {includeValueLegends} from "./value-square";
import { syncLines } from "./connectors";
import {
  stackItems,
  setLayer,
  layerCommands,
  type LayerCommand,
} from "./layers";
import {
  bounds,
  outerBox,
  constrainGeometry,
  limitTranslation,
} from "./geometry";
import { resizeSelection } from "./transform";
import { useEffect, useRef, useState } from "react";
import {
  type Doc,
  type Workspace,
  type Slide,
  type Item,
  type Clock,
  clockAction,
  copyItems,
  documentIds, documentVersion,
  reserveId,
  clone,
  startLive,
  endLive,
  liveChanges,
  slide,
} from "./model";
import {
  finderLibrary, saveWorkspace,
  fullEntry,
  compactEntry,
  appAvailability,
} from "./storage";
import type { TimerOp } from "./SlideView";
export function useStudio(initial: Workspace) {
  const [w, setW] = useState(initial),
    latest = useRef(w);
  const [saved, status] = useState("Lokal gespeichert"),
    saving = useRef(false),
    pending = useRef(false);
  const [editorIndex, setIndex] = useState(0),
    [selected, selectIds] = useState<string[]>([]),
    [editing, setEditingState] = useState<string | null>(null);
  const [editorClocks, setEditorClocks] = useState<Record<string, Clock>>({}),
    audio = useRef<AudioContext | null>(null);
  const [uncovered, setUncovered] = useState<string[]>([]);
  type UndoState = Doc | { methodDoc: Doc; index: number; step: number } | { uncovered: string[]; doc?: Doc };
  const history = useRef<{ past: UndoState[]; future: UndoState[] }>({
      past: [],
      future: [],
    }),
    clipboard = useRef<{
      source?: string;
      items: Item[];
      media: Record<string, string>;
    }>({
      items: [],
      media: {},
    });
  const live = w.live,
    doc = live?.doc ?? w.entries.find((e) => e.doc.id === w.active)!.doc,
    clocks = live?.clocks ?? editorClocks;
  const index = Math.max(
      0,
      Math.min(doc.slides.length - 1, live?.index ?? editorIndex),
    ),
    s = doc.slides[index],
    stack = stackItems(doc, s),
    it = stack.find((i) => selected.includes(i.id));
  const [notice, setNotice] = useState("");
  function report(e: unknown) {
    setNotice((e instanceof Error ? e.message : String(e)).replace(/^(?:Error: )?Error invoking remote method '[^']+': (?:Error: )?/,""));
  }
  const failed = useRef<Workspace | null>(null);
  const writing = useRef<Promise<boolean> | null>(null);
  function flush(): Promise<boolean> {
    if (writing.current) return writing.current;
    liveMark("Speichern beginnt");
    saving.current = true;
    writing.current = (async () => {
      try {
        while (pending.current) {
          pending.current = false;
          const committed=latest.current;
          try{await saveWorkspace(committed); failed.current=null}
          catch(e){failed.current=committed;throw e}
        }
        status(finderLibrary?"In der Bibliothek gespeichert":"Lokal gespeichert");
        return true;
      } catch (e) {
        pending.current = true;
        status("Speichern fehlgeschlagen");
        report(e);
        return false;
      } finally {
        saving.current = false;
        liveMark("Speichern beendet");
      }
    })().finally(() => {
      writing.current = null;
    });
    return writing.current;
  }
  const delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function update(fn: (w: Workspace) => Workspace, batch = false) {
    const next = fn(latest.current);
    latest.current = next;
    setW(next);
    pending.current = true;
    status("Speichert …");
    if (window.folioDesktop?.save || batch) {
      if (!delay.current)
        delay.current = setTimeout(() => {
          delay.current = undefined;
          void flush();
        }, 250);
    } else void flush();
  }
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => {
      if (pending.current || saving.current) {
        void flush();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    if (window.folioDesktop) window.folioFlushForClose = flush;
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("beforeunload", unload);
      delete window.folioFlushForClose;
    };
  }, []);

  const textHistory = useRef<string | null>(null);
  function setEditing(id: string | null) {
    textHistory.current = null;
    setEditingState(id);
  }
  function editText(id: string, html: string) {
    const state = latest.current,
      current =
        state.live?.doc ??
        state.entries.find((e) => e.doc.id === state.active)!.doc;
    const target = current.slides.find((sl) =>
        sl.items.some((obj) => obj.id === id && (sl.id === s.id || obj.global)),
      ),
      obj = target?.items.find((i) => i.id === id);
    if (!obj || obj.locked || obj.html === html) return;
    if (textHistory.current !== id) {
      history.current.past = [...history.current.past.slice(-59), current];
      history.current.future = [];
      textHistory.current = id;
    }
    const updated = growText({ ...obj, html });
    const next = {
      ...current,
      slides: current.slides.map((sl) =>
        sl === target
          ? { ...sl, items: sl.items.map((i) => (i === obj ? updated : i)) }
          : sl,
      ),
    };
    if (
      (updated.w !== obj.w || updated.h !== obj.h) &&
      next.slides.some((sl) => sl.items.some((it) => it.connection))
    ) {
      const copy = structuredClone(next);
      syncLines(copy);
      replace(copy);
    } else replace(next);
  }
  function clear() {
    selectIds([]);
    setEditing(null);
  }
  const session = useRef(0);
  function resetHistory() {
    session.current++;
    setUncovered([]);
    history.current = { past: [], future: [] };
    clear();
  }
  function replace(d: Doc, batch = false) {
    update(
      (state) =>
        state.live
          ? {
              ...state,
              live: {
                ...state.live,
                doc: d,
                index: Math.min(state.live.index, d.slides.length - 1),
              },
            }
          : {
              ...state,
              entries: state.entries.map((e) =>
                e.doc.id === d.id ? { ...e, doc: d, touched: Date.now() } : e,
              ),
            },
      batch,
    );
  }
  function change(fn: (d: Doc) => void, nextUncovered?: string[], methodSlide=false) {
    const state = latest.current,
      current =
        state.live?.doc ??
        state.entries.find((e) => e.doc.id === state.active)!.doc;
    const d = {
      ...current,
      media: { ...current.media },
      // Frozen slides are immutable. Reuse their media and elements across undo steps.
      slides: current.slides.map(({states,...sl})=>states?{...clone(sl),states:[...states]}:clone(sl)),
    };
    fn(d);
    d.version=documentVersion(d);
    cleanLinks(d);
    syncStatistics(d);
    syncCharts(d);
    const original = new Map(
      current.slides.flatMap((sl) =>
        sl.items.map((it) => [it.id, it] as const),
      ),
    );
    for (const sl of d.slides)
      for (const obj of sl.items) {
        const old = original.get(obj.id),
          wantedW = obj.w,
          wantedH = obj.h;
        constrainGeometry(obj, old);
        if (
          (obj.kind === "text" || obj.kind === "shape") &&
          (!old ||
            (
              [
                "html",
                "font",
                "size",
                "leading",
                "weight",
                "shape",
                "align",
              ] as const
            ).some((k) => obj[k] !== old[k]))
        )
          growText(obj);
        // Keep newly expanded tables on the slide when possible. A deliberate drag keeps its anchor.
        if (
          obj.kind === "table" &&
          (!old || obj.w > wantedW + 0.001 || obj.h > wantedH + 0.001)
        ) {
          const box = outerBox(obj);
          if (!old || (old.x === obj.x && old.y === obj.y)) {
            obj.x +=
              Math.max(0, Math.min(box.x, Math.max(0, d.width - box.w))) -
              box.x;
            obj.y +=
              Math.max(0, Math.min(box.y, Math.max(0, d.height - box.h))) -
              box.y;
          }
        }
      }
    syncLines(d);
    const globalIds = new Set(
      d.slides.flatMap((sl) =>
        sl.items.filter((it) => it.global).map((it) => it.id),
      ),
    );
    const owners = new Map<string, string>();
    for (const sl of d.slides)
      for (const obj of sl.items)
        if (obj.group && !obj.global) {
          const owner = owners.get(obj.group);
          if (owner && owner !== sl.id) delete obj.group;
          else owners.set(obj.group, sl.id);
        }
    for (const sl of d.slides)
      if (sl.order) {
        const localIds = new Set(sl.items.map((it) => it.id));
        sl.order = sl.order.filter(
          (id) => localIds.has(id) || globalIds.has(id),
        );
      }
    history.current.past = [...history.current.past.slice(-59),
      methodSlide ? { methodDoc:current, index, step:live?.step??0 } : nextUncovered === undefined ? current : { doc: current, uncovered }];
    history.current.future = [];
    if (nextUncovered !== undefined) setUncovered(nextUncovered);
    replace(d);
  }
  function applyInk(slideId: string, stroke: Item | null, erased: Set<string>) {
    const state = latest.current,
      current =
        state.live?.doc ??
        state.entries.find((e) => e.doc.id === state.active)!.doc;
    if (
      current.id !== doc.id ||
      !current.slides.some((sl) => sl.id === slideId)
    )
      return;
    const slides = current.slides.map((sl) => {
      if (stroke && sl.id === slideId)
        return {
          ...sl,
          items: [...sl.items, stroke],
          order: [...stackItems(current, sl).map((it) => it.id), stroke.id],
        };
      if (erased.size)
        return {
          ...sl,
          items: sl.items.filter(
            (it) => !erased.has(it.id) || it.kind !== "ink" || it.locked,
          ),
          order: sl.order?.filter((id) => !erased.has(id)),
        };
      return sl;
    });
    history.current.past = [...history.current.past.slice(-59), current];
    history.current.future = [];
    const next = { ...current, slides };
    if (erased.size && slides.some((s) => s.items.some((i) => i.connection))) {
      next.slides = clone(slides);
      syncLines(next);
    }
    replace(next, true);
  }
  function editSlide(fn: (slide: Slide) => void) {
    change((d) => {
      const target = d.slides.find((a) => a.id === s.id);
      if (target) fn(target);
    });
  }
  function editElements(fn: (items: Item[]) => void) {
    change((d) => fn(stackItems(d, d.slides[index])));
  }
  function uncover(id: string) {
    if (!live) return;
    const ids = revealIds(stack, id, uncovered, live.step ?? 0);
    if (!ids.length) return;
    history.current.past = [...history.current.past.slice(-59), { uncovered }];
    history.current.future = [];
    setUncovered([...uncovered, ...ids]);
    clear();
  }
  function undo(redo = false) {
    const from = redo ? history.current.future : history.current.past,
      to = redo ? history.current.past : history.current.future;
    const d = from.pop();
    if (d) {
      if ("methodDoc" in d) {
        to.push({methodDoc:doc,index,step:live?.step??0});
        replace(d.methodDoc);go(d.index,d.step);return;
      }
      if ("uncovered" in d) {
        to.push(d.doc ? { doc, uncovered } : { uncovered });
        setUncovered(d.uncovered);
        if (d.doc) replace(d.doc);
        clear();
        return;
      }
      to.push(doc);
      replace(d);
      const restored = d.slides.find((sl) => sl.id === s.id);
      if (
        selected.length === 1 &&
        it?.kind === "table" &&
        restored &&
        stackItems(d, restored).some((obj) => obj.id === it.id)
      )
        setEditing(null);
      else clear();
    }
  }
  function go(n: number, step = 0) {
    const state = latest.current;
    const current =
      state.live?.doc ??
      state.entries.find((e) => e.doc.id === state.active)!.doc;
    const target = Math.max(0, Math.min(current.slides.length - 1, n));
    clear();
    if (state.live)
      update((w) => ({ ...w, live: { ...w.live!, index: target, step } }));
    else setIndex(target);
  }
  const opening = useRef(0);
  async function open(id: string) {
    const ticket = ++opening.current;
    const target = latest.current.entries.find((e) => e.doc.id === id);
    if (!target || target.doc.template) return false;
    let full = target,
      previous: typeof target | undefined;
    try {
      if (window.folioDesktop?.project && latest.current.active !== id) {
        if (!(await flush())) return false;
        full = await fullEntry(target);
        previous = await compactEntry(latest.current.active);
      }
    } catch (e) {
      report(e);
      return false;
    }
    const issues = await appAvailability(full.doc).catch(() => [
      "Anwendungsressourcen konnten beim Öffnen nicht geprüft werden.",
    ]);
    if (ticket !== opening.current) return false;
    if (issues.length) report(issues.join("\n"));
    resetHistory();
    setEditorClocks({});
    setIndex(0);
    update((w) => ({
      ...w,
      active: id,
      entries: w.entries.map((e) =>
        e.doc.id === id
          ? { ...full, touched: Date.now() }
          : e.doc.id === previous?.doc.id
            ? previous
            : e,
      ),
    }));
    return true;
  }
  function begin() {
    resetHistory();
    update((w) => startLive(w, index));
  }
  function finish(action: "apply" | "discard" | "copy", name?: string) {
    setIndex(index);
    resetHistory();
    setEditorClocks({});
    update((w) => endLive(w, action, name));
  }
  function select(id: string, multi = false) {
    const el = stack.find((i) => i.id === id);
    if (!el) return;
    const ids = el.group
      ? stack.filter((i) => i.group === el.group).map((i) => i.id)
      : [id];
    selectIds((prev) =>
      multi
        ? prev.includes(id)
          ? prev.filter((i) => !ids.includes(i))
          : [...new Set([...prev, ...ids])]
        : ids,
    );
  }
  function selectMany(ids: string[], add: boolean) {
    const groups = new Set(
      stack
        .filter((it) => ids.includes(it.id) && it.group)
        .map((it) => it.group),
    );
    const picked = stack
      .filter((it) => ids.includes(it.id) || (it.group && groups.has(it.group)))
      .map((it) => it.id);
    selectIds((prev) => (add ? [...new Set([...prev, ...picked])] : picked));
  }
  function patch(p: Partial<Item>) {
    if (p.cover !== undefined) {
      const parts = stack.filter(obj => selected.includes(obj.id));
      if (!parts.length || parts.some(obj => obj.locked)) return;
      const ids = new Set(parts.map(obj => obj.id));
      // Re-covering a previously revealed selection is one undoable edit.
      const next = live && p.cover ? uncovered.filter(id => !ids.has(id)) : undefined;
      change(d => stackItems(d, d.slides[index]).forEach(obj => {
        if (ids.has(obj.id)) Object.assign(obj, p);
      }), next);
      return;
    }
    if (
      selected.length > 1 &&
      [p.x, p.y, p.w, p.h].some((n) => n !== undefined)
    ) {
      const parts = stack.filter((i) => selected.includes(i.id));
      if (parts.some((i) => i.locked)) return;
      const box = bounds(parts);
      if (p.w !== undefined || p.h !== undefined) {
        const changes = resizeSelection(parts, p.w !== undefined ? "e" : "s", {
          x: (p.w ?? box.w) - box.w,
          y: (p.h ?? box.h) - box.h,
        }).changes;
        editElements((items) =>
          items.forEach((it) => {
            if (changes.has(it.id)) Object.assign(it, changes.get(it.id));
          }),
        );
      } else move((p.x ?? box.x) - box.x, (p.y ?? box.y) - box.y);
      return;
    }
    editElements((items) =>
      items.forEach((i) => {
        if (!selected.includes(i.id) || i.locked) return;
        if (
          i.kind === "app" &&
          i.proportional &&
          (p.w !== undefined || p.h !== undefined)
        ) {
          const ratio = p.w !== undefined ? p.w / i.w : p.h! / i.h;
          Object.assign(i, p, { w: i.w * ratio, h: i.h * ratio });
        } else Object.assign(i, p);
      }),
    );
  }
  function action(a: string) {
    const ids = new Set(selected),
      arr = stack.filter((i) => ids.has(i.id) && !i.locked);
    if (a === "copy") {
      const items = clone(includeValueLegends(stack,ids));
      const media: Record<string, string> = {};
      for (const obj of items)
        for (const key of [obj.asset, obj.pdfAsset])
          if (key) media[key] = doc.media[key];
      clipboard.current = { source: doc.id, items, media };
      return;
    }
    if (a === "paste" || a === "duplicate") {
      const used = documentIds(doc),
        mapping = new Map<string, string>();
      const els = copyItems(
        a === "paste"
          ? clipboard.current.items
          : includeValueLegends(stack,ids),
        24,
        used,
        a === "duplicate" || clipboard.current.source === doc.id,
      );
      if (els.length) {
        change((d) => {
          if (a === "paste")
            for (const obj of els)
              for (const field of ["asset", "pdfAsset"] as const) {
                const key = obj[field];
                if (!key) continue;
                const data = clipboard.current.media[key];
                if (!mapping.has(key))
                  mapping.set(
                    key,
                    Object.hasOwn(d.media, key) && d.media[key] === data
                      ? key
                      : reserveId(used, key),
                  );
                obj[field] = mapping.get(key)!;
                d.media[obj[field]!] = data;
              }
          d.slides[index].items.push(...els);
        });
        selectIds(els.map((i) => i.id));
      }
      return;
    }
    if (!it) return;
    if (a === "lock") {
      const locked = !it.locked;
      editElements((items) =>
        items.forEach((i) => {
          if (ids.has(i.id)) i.locked = locked;
        }),
      );
      return;
    }
    if (!arr.length || arr.length !== ids.size) return;
    const movable = new Set(arr.map((i) => i.id));
    if (Object.hasOwn(layerCommands, a)) {
      change((d) => setLayer(d, d.slides[index], ids, a as LayerCommand));
      return;
    }
    if (a === "delete") {
      change((d) => {
        for (const sl of d.slides) {
          const removed=new Set(sl.items.filter(i=>i.kind==="valueLegend"&&i.valueSource&&movable.has(i.valueSource)&&!i.locked).map(i=>i.id));
          sl.items = sl.items.filter((i) => !movable.has(i.id)&&!removed.has(i.id));
          sl.order = sl.order?.filter((id) => !movable.has(id)&&!removed.has(id));
        }
      });
      clear();
      return;
    }
    editElements((items) => {
      const parts = items.filter((i) => movable.has(i.id));
      if (a === "group" && parts.length >= 2) {
        const g = reserveId(documentIds(doc));
        parts.forEach((i) => (i.group = g));
      }
      if (a === "ungroup") parts.forEach((i) => delete i.group);
      if (["left", "center", "right"].includes(a)) {
        const left =
            parts.length === 1 ? 0 : Math.min(...parts.map((i) => i.x)),
          right =
            parts.length === 1
              ? doc.width
              : Math.max(...parts.map((i) => i.x + i.w));
        parts.forEach(
          (i) =>
            (i.x =
              a === "left"
                ? left
                : a === "right"
                  ? right - i.w
                  : (left + right - i.w) / 2),
        );
      }
      if ((a === "distribute" || a === "distributeY") && parts.length >= 3) {
        const k = a === "distribute" ? "x" : "y",
          size = k === "x" ? "w" : "h";
        parts.sort((p, q) => p[k] - q[k]);
        let pos = parts[0][k];
        const end = parts.at(-1)!;
        const gap =
          (end[k] +
            end[size] -
            pos -
            parts.reduce((sum, i) => sum + i[size], 0)) /
          (parts.length - 1);
        parts.forEach((i) => {
          i[k] = pos;
          pos += i[size] + gap;
        });
      }
    });
  }
  function move(dx: number, dy: number, id?: string) {
    const ids = id && !selected.includes(id) ? [id] : selected;
    const parts = stack.filter((i) => ids.includes(i.id));
    if (!parts.length || parts.some((i) => i.locked) ||
        (live && !canTransformSelection(parts, new Set(uncovered), live.step ?? 0))) return;
    const shift = limitTranslation(parts, dx, dy);
    editElements((items) =>
      items.forEach((i) => {
        if (ids.includes(i.id) && !i.locked) {
          i.x += shift.x;
          i.y += shift.y;
        }
      }),
    );
  }
  function newSlide(duplicate = false, initial?: Item[]) {
    const used = documentIds(doc);
    const v = duplicate
      ? {
          ...clone(s),
          id: reserveId(used),
          name: s.name + " – Kopie",
          states:s.states?.map(state=>({...clone(state),id:reserveId(used)})),
          items: copyItems(s.items, 0, used),
        }
      : slide();
    if (!duplicate && doc.design?.bg) v.bg = doc.design.bg;
    if (duplicate)
      for (const it of v.items) if (it.link === s.id) it.link = v.id;
    if (duplicate && s.order) {
      const ids = new Map(s.items.map((it, n) => [it.id, v.items[n].id]));
      v.order = s.order.map((id) => ids.get(id) ?? id);
    }
    if (initial) v.items=initial;
    change((d) => d.slides.splice(index + 1, 0, v),undefined,!!initial);
    go(index + 1);
  }
  function prepareTimerSound(){
    try{
      audio.current??=new AudioContext();
      void audio.current.resume().catch(()=>{});
    }catch{/* Timer remains functional if system audio is unavailable. */}
  }
  function timer(id: string, op: TimerOp, delta?: number) {
    const obj = doc.slides.flatMap((s) => s.items).find((i) => i.id === id);
    if (!obj || obj.wallClock) return;
    if (obj.sound) prepareTimerSound();
    const run = (c: Record<string, Clock>) => ({
      ...c,
      [id]: clockAction(c[id], obj.seconds ?? 300, Date.now(), op, delta),
    });
    if (live)
      update((w) => ({
        ...w,
        live: { ...w.live!, clocks: run(w.live!.clocks) },
      }));
    else setEditorClocks(run);
  }
  useEffect(() => {
    const ends = Object.entries(clocks).filter(([, c]) => c.end != null);
    if (!ends.length) return;
    const timeout = setTimeout(
      () => {
        const now = Date.now(),
          due = ends.filter(([, c]) => c.end! <= now);
        const next = { ...clocks };
        for (const [id] of due) {
          next[id] = { left: 0, end: null, finished: true };
          if (
            audio.current &&
            doc.slides.some((s) => s.items.some((i) => i.id === id && i.sound))
          ) {
            const ctx = audio.current,
              o = ctx.createOscillator(),
              gain = ctx.createGain();
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(
              0.001,
              ctx.currentTime + 0.4,
            );
            o.connect(gain);
            gain.connect(ctx.destination);
            o.start();
            o.stop(ctx.currentTime + 0.4);
          }
        }
        if (live)
          update((w) =>
            w.live ? { ...w, live: { ...w.live, clocks: next } } : w,
          );
        else setEditorClocks(next);
      },
      Math.max(1, Math.min(...ends.map(([, c]) => c.end!)) - Date.now() + 1),
    );
    return () => clearTimeout(timeout);
  }, [clocks, doc, !!live]);
  return {
    w,
    live,
    doc,
    clocks,
    index,
    s,
    it,
    selected,
    selectIds,
    selectMany,
    session,
    editing,
    setEditing,
    editText,
    saved,
    flush,
    reloadAfterCopy:()=>{
      if(failed.current!==latest.current || saving.current) {
        report("Seit der Sicherung gab es weitere Änderungen. Bitte erneut sichern.");
        return;
      }
      pending.current=false;
      window.location.reload();
    },
    notice,
    report,
    setNotice,
    update,
    clear,
    change,
    editSlide,
    applyInk,
    editElements,
    stack,
    undo,
    uncover,
    uncovered,
    history,
    go,
    open,
    begin,
    finish,
    liveChanges:()=>liveChanges(latest.current),
    select,
    patch,
    action,
    move,
    newSlide,
    timer,
    prepareTimerSound,
  };
}
