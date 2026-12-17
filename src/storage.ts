import { webTrial, webExport } from "./web-file";
import { pilotMode, pilotApplications, pilotMedia } from "./scorm";
import { createStore, get, set } from "idb-keyval";
import { type Doc, type Workspace, type Entry, blank } from "./model";
import type { Delta } from "./desktop";
import { readDoc, readWorkspace, verifiedDoc } from "./validation";
export { cleanHTML, readDoc, cleanMedia } from "./validation";
const store = createStore("folio-studio-v1", "workspace");
let previous: Workspace | undefined;
export let libraryPath = "";
export let finderLibrary = false;
export let icloudLibrary = false;
export let hasEmergency = false;
export const startupIssues: string[] = [];
window.folioDesktop?.onVerify?.(async (kind, value) => {
  if (kind === "cover") {
    const { cover } = await import("./preview");
    return { preview: await cover(await verifiedDoc(value)) };
  }
  if (kind === "project") await verifiedDoc(value);
  else {
    const issues: string[] = [];
    await readWorkspace(value, issues);
    if (issues.length) throw Error(issues.join(" · "));
  }
});
const loadedDocuments = new WeakSet<Doc>();
export async function appAvailability(doc: Doc) {
  const refs = doc.slides.flatMap(s=>[s,...s.states??[]]).flatMap((sl) =>
    sl.items.flatMap((it) =>
      ["app", "audio", "video"].includes(it.kind) && it.app ? [it.app] : [],
    ),
  );
  if (!refs.length) return [];
  if (window.folioDesktop?.apps) return window.folioDesktop.apps.check(refs);
  return refs
    .filter(
      (ref) => !pilotApplications.has(ref.rev) && !pilotMedia.has(ref.rev),
    )
    .map((ref) => ref.name + " · Nur als Vorschau verfügbar.");
}
export async function checkLesson(doc: Doc) {
  const issues = await appAvailability(doc);
  try {
    await verifiedDoc(doc);
  } catch (e) {
    issues.push(e instanceof Error ? e.message : String(e));
  }
  return issues;
}
export async function fullEntry(entry: Entry) {
  if (!entry.deferred) return entry;
  const full = await window.folioDesktop!.project(
    entry.doc.id,
    entry.deferred.key,
  );
  const doc = await verifiedDoc(full.doc);
  loadedDocuments.add(doc);
  return { ...full, doc };
}
export async function compactEntry(id: string) {
  const entry = await window.folioDesktop!.summary(id);
  loadedDocuments.add(entry.doc);
  return entry;
}
async function readLibrary(input: Workspace) {
  const w = await readWorkspace(input, startupIssues);
  const summaries = new Map(input.entries.map((e) => [e.doc.id, e.deferred]));
  for (const entry of w.entries)
    if (summaries.get(entry.doc.id))
      entry.deferred = summaries.get(entry.doc.id);
  return w;
}
async function example(): Promise<Workspace> {
  const response = await fetch("./examples/Licht-und-Schatten.folio");
  if (!response.ok)
    throw Error("Beispielpräsentation konnte nicht geladen werden.");
  return withProject(readDoc(await response.json()));
}
function withProject(doc: Doc): Workspace {
  return {
    version: 1,
    active: doc.id,
    entries: [{ doc, folder: "", favorite: false, touched: Date.now() }],
    folders: [],
    live: null,
  };
}
export async function loadWorkspace(): Promise<Workspace> {
  const native = window.folioDesktop;
  const disk = await native?.open(true);
  libraryPath = disk?.path ?? "";
  finderLibrary=!!disk?.tree;
  icloudLibrary=!!disk?.icloud;
  hasEmergency=!!disk?.emergency;
  let w: Workspace;
  if (!disk || disk.first) {
    const raw = await get("current", store);
    if (raw) {
      if (native)
        await native.preserve({
          current: raw,
          backup: await get("backup", store),
        });
      try {
        w = await readWorkspace(raw, startupIssues);
      } catch (e) {
        const backup = await get("backup", store);
        if (!backup) throw e;
        startupIssues.push("Letzte lesbare Bibliothekssicherung geladen.");
        w = await readWorkspace(backup, startupIssues);
      }
      if (startupIssues.length)
        await set(
          "unrepaired-original",
          (await get("unrepaired-original", store)) ?? raw,
          store,
        );
      else if (!native) await set("backup", raw, store);
      if (!w.entries.length)
        w = { ...w, ...withProject(blank()), folders: w.folders };
    } else if (disk?.workspace.entries.length)
      w = {
        ...disk.workspace,
        entries: [],
        folders: [],
        live: null,
        active: "",
      };
    else w = await example();
    if (native) {
      const imported = await native.init(w);
      startupIssues.push(...imported.issues);
      w = await readLibrary(imported);
    } else await set("current", w, store);
  } else {
    startupIssues.push(...disk.workspace.issues);
    w = await readLibrary(disk.workspace);
  }
  // A recovered live session remains local until the teacher explicitly applies
  // it or saves a lesson copy. Opening a library never republishes that session.
  previous = w;
  if (!w.entries.some((e) => !e.doc.template)) {
    const first = withProject(blank());
    w = {
      ...first,
      entries: [...w.entries, ...first.entries],
      folders: w.folders,
    };
    // A disconnected or empty directory must not acquire an accidental placeholder.
    if(!finderLibrary)await saveWorkspace(w);
  }
  const active = w.entries.find((e) => e.doc.id === w.active);
  if (active?.deferred) {
    const full = await fullEntry(active);
    w = { ...w, entries: w.entries.map((e) => (e === active ? full : e)) };
    previous = w;
  }
  return w;
}
export async function saveWorkspace(w: Workspace) {
  if (pilotMode() || webTrial()) return;
  const native = window.folioDesktop;
  if (!native?.save) {
    await set("current", w, store);
    previous = w;
    return;
  }
  const changes: Delta["changes"] = [],
    recent: Record<string, number> = {};
  function diff<T>(
    type: "folder" | "project",
    before: T[],
    after: T[],
    id: (item: T) => string,
  ) {
    const old = new Map(before.map((obj) => [id(obj), obj]));
    for (const obj of after) {
      const key = id(obj);
      const last = old.get(key);
      const entry = obj as Entry,
        prior = last as Entry | undefined;
      const touchOnly =
        type === "project" &&
        prior &&
        (prior.doc === entry.doc || loadedDocuments.has(entry.doc)) &&
        prior?.folder === entry.folder &&
        prior?.favorite === entry.favorite;
      if (type === "project" && entry.touched !== prior?.touched)
        recent[key] = entry.touched;
      if (last !== obj && !touchOnly)
        changes.push({
          type,
          id: key,
          value: obj as Delta["changes"][number]["value"],
        });
      old.delete(key);
    }
    for (const key of old.keys()) changes.push({ type, id: key, value: null });
  }
  diff("folder", previous?.folders ?? [], w.folders, (f) => f.id);
  diff("project", previous?.entries ?? [], w.entries, (e) => e.doc.id);
  const sameDocument = !!w.live && w.live.doc === previous?.live?.doc;
  const live =
    sameDocument && w.live
      ? { index: w.live.index, clocks: w.live.clocks, step: w.live.step }
      : w.live;
  const result = await native.save({
    changes,
    recent,
    active: w.active,
    live,
    reuseLiveDoc: sameDocument,
  });
  if (result?.needLiveDoc) {
    const retry = await native.save({changes, recent, active: w.active, live: w.live});
    if (retry?.needLiveDoc) throw Error("Sitzungsdokument konnte nicht gesichert werden.");
  }
  previous = w;
}
export function download(data: Blob, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(data);
  a.href = url;
  a.download = name;
  // Follow the activating user gesture synchronously inside the SCO.
  // Some browser hosts ignore a detached download anchor.
  const trial = webTrial();
  if (trial) {
    a.hidden = true;
    document.body.append(a);
  }
  a.click();
  if (trial) setTimeout(() => a.remove(), 1000);
  setTimeout(() => URL.revokeObjectURL(url), trial ? 60000 : 2000);
}
export async function exportProject(d: Doc) {
  if (webTrial()) return download(webExport(d),d.name+".folio");
  if (
    !window.folioDesktop &&
    d.slides.some((s) =>
      s.items.some((i) => ["app", "audio", "video"].includes(i.kind)),
    )
  )
    throw Error(
      "Zum Export mit lokalen Anwendungsressourcen bitte die Desktopfassung verwenden.",
    );
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(d)),
  );
  const revision = {
    id: Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join(""),
  };
  const data = JSON.stringify({ ...d, revision });
  if (window.folioDesktop?.saveProject)
    await window.folioDesktop.saveProject(d.name, data);
  else
    download(new Blob([data], { type: "application/json" }), d.name + ".folio");
}
export function dataUrl(file: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = () => fail(Error("Datei ist nicht lesbar."));
    reader.readAsDataURL(file);
  });
}
