import { createStore, get, set } from "idb-keyval";
import DOMPurify from "dompurify";
import { type Doc, type Workspace } from "./model";
const store = createStore("folio-studio-v1", "workspace");
export const cleanHTML = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "b",
      "strong",
      "i",
      "em",
      "u",
      "s",
      "br",
      "p",
      "div",
      "ul",
      "ol",
      "li",
      "span",
      "font",
    ],
    ALLOWED_ATTR: ["color", "face", "size"],
  });
export function readDoc(value: unknown): Doc {
  const d = structuredClone(value) as Doc;
  const str = (s: unknown) => typeof s === "string";
  const num = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  const ids = new Set<string>();
  const checkId = (id: unknown) =>
    str(id) && !!id && !ids.has(id as string) && !!ids.add(id as string);
  if (
    d?.version !== 1 ||
    !checkId(d.id) ||
    !str(d.name) ||
    !num(d.width) ||
    !num(d.height) ||
    d.width <= 0 ||
    d.height <= 0 ||
    !d.media ||
    typeof d.media !== "object" ||
    !Array.isArray(d.slides) ||
    !d.slides.length
  )
    throw Error("Unbekanntes oder beschädigtes Folio-Projekt.");
  for (const data of Object.values(d.media))
    if (
      !str(data) ||
      !/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/.test(
        data,
      )
    )
      throw Error("Ungültige Bilddaten.");
  for (const s of d.slides) {
    if (!checkId(s.id) || !str(s.name) || !str(s.bg) || !Array.isArray(s.items))
      throw Error("Ungültige Folie.");
    if (
      s.order !== undefined &&
      (!Array.isArray(s.order) || !s.order.every(str))
    )
      throw Error("Ungültige Ebenenreihenfolge.");
    if (s.bgAsset !== undefined && !Object.hasOwn(d.media, s.bgAsset))
      throw Error("Das Hintergrundbild fehlt.");
    for (const it of s.items) {
      if (
        !checkId(it.id) ||
        !["text", "image", "shape", "timer"].includes(it.kind) ||
        ![it.x, it.y, it.w, it.h, it.rotation, it.opacity].every(num) ||
        it.w <= 0 ||
        it.h <= 0
      )
        throw Error("Ungültiges Folienelement.");
      if (it.kind === "image" && !Object.hasOwn(d.media, it.asset ?? ""))
        throw Error("Ein eingebettetes Bild fehlt.");
      if (it.kind === "text") it.html = cleanHTML(String(it.html ?? ""));
      if (it.kind === "timer" && (!num(it.seconds) || it.seconds! <= 0))
        throw Error("Ungültige Timerdauer.");
    }
  }
  return d;
}
export async function loadWorkspace() {
  return await get<Workspace>("current", store);
}
export async function backupWorkspace() {
  return await get<Workspace>("backup", store);
}
export async function saveWorkspace(value: Workspace) {
  await set("current", value, store);
}
export async function backup(value: Workspace) {
  await set("backup", value, store);
}
export function download(data: Blob, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(data);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const exportProject = (d: Doc) =>
  download(
    new Blob([JSON.stringify(d)], { type: "application/json" }),
    d.name + ".folio",
  );
export function dataUrl(file: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = () => fail(Error("Datei ist nicht lesbar."));
    reader.readAsDataURL(file);
  });
}
