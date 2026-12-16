import { useEffect, useRef, useState } from "react";
import * as db from "idb-keyval";
import { webTrial } from "./web-file";
import { Images, Plus } from "lucide-react";
import { Floating } from "./Floating";
import { imageAccept, imageResource } from "./file-import";
import { cleanMedia } from "./validation";
import { designDefaults } from "./design";
import type { Doc } from "./model";
import { pilotMode } from "./scorm";
const held = new Map<string,unknown>();
const get = async <T,>(name:string):Promise<T|undefined> => webTrial() ? structuredClone(held.get(name)) as T|undefined : db.get<T>(name);
const set = async (name:string,v:unknown) => webTrial()? held.set(name,structuredClone(v)) : db.set(name,v);
const del = async (name:string) => webTrial()? held.delete(name) : db.del(name);
export interface Picture {
  id: string;
  name: string;
  thumb: string;
  w: number;
  h: number;
  used: number;
}
export interface Collection {
  version: 1;
  images: Picture[];
  colors: string[];
}
const blank = (): Collection => ({ version: 1, images: [], colors: [] });
const key = "folio-material-collection-v1";
export const pictureDrop = "application/x-folio-bibliotheksbild";
async function call(
  action: string,
  p: Record<string, unknown> = {},
): Promise<Collection | string> {
  if (window.folioDesktop?.collection)
    return window.folioDesktop.collection(action, p);
  const s: Collection = (await get<Collection>(key)) ?? blank(),
    id = String(p.id),
    i = s.images.find((i) => i.id === id);
  if (action === "list") return s;
  if (action === "source") {
    if (!i) throw Error("Bild nicht mehr vorhanden.");
    const src = await get<string>(key + id);
    if (!src) throw Error("Bilddatei fehlt.");
    return src;
  }
  if (action === "color" || action === "uncolor") {
    const c = String(p.color);
    s.colors = s.colors.filter((v) => v !== c);
    if (action === "color") s.colors.unshift(c);
  }
  if (action === "add") {
    const src = String(p.src);
    const sum = await crypto.subtle.digest(
      "SHA-256",
      Uint8Array.from(atob(src.slice(src.indexOf(",") + 1)), (c) =>
        c.charCodeAt(0),
      ),
    );
    const k = Array.from(new Uint8Array(sum), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    if (!s.images.some((i) => i.id === k)) {
      await set(key + k, src);
      s.images.push({
        id: k,
        name: String(p.name),
        w: Number(p.w),
        h: Number(p.h),
        thumb: String(p.thumb),
        used: 0,
      });
    }
  }
  if (i && action === "use")
    i.used = Math.max(Date.now(), ...s.images.map((x) => x.used + 1));
  if (i && action === "rename")
    i.name = String(p.name).trim().slice(0, 160) || "Bild";
  if (i && action === "remove")
    s.images = s.images.filter((img) => img.id !== id);
  s.images.sort((a, b) => b.used - a.used);
  await set(key, s);
  if (action === "remove") await del(key + id);
  return s;
}
export function useCollection(report: (e: unknown) => void) {
  const [data, setData] = useState(blank),
    queue = useRef<Promise<unknown>>(Promise.resolve());
  function update(action: string, p: Record<string, unknown> = {}) {
    const run = queue.current.then(async () => {
      const s = await call(action, p);
      if (typeof s !== "string") setData(s);
      return s;
    });
    queue.current = run.catch(() => {});
    return run;
  }
  useEffect(() => {
    if (pilotMode()) return;
    void update("list").catch(report);
    const changed = (e: Event) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.type === "color" && !el.disabled)
        void update("color", { color: el.value.toLowerCase() }).catch(report);
    };
    const swatch = (e: Event) => {
      const c = (e.target as Element)?.closest<HTMLElement>(
        "[data-chosen-color]:not(:disabled)",
      )?.dataset.chosenColor;
      if (c) void update("color", { color: c.toLowerCase() }).catch(report);
    };
    document.addEventListener("click", swatch, true);
    document.addEventListener("change", changed, true);
    return () => {
      document.removeEventListener("click", swatch, true);
      document.removeEventListener("change", changed, true);
    };
  }, []);
  return { data, update };
}
type Store = ReturnType<typeof useCollection>;
export function Palette({
  store,
  design = [],
  report,
}: {
  store: Store;
  design?: string[];
  report: (e: unknown) => void;
}) {
  const [el, setEl] = useState<HTMLInputElement | null>(null);
  useEffect(() => {
    const open = (e: MouseEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type === "color") {
        e.preventDefault();
        e.stopPropagation();
        setEl(e.target);
      }
    };
    document.addEventListener("contextmenu", open, true);
    return () => document.removeEventListener("contextmenu", open, true);
  }, []);
  const colors = Array.from(
    new Set([...store.data.colors, ...design, ...designDefaults.palette]),
  );
  return (
    <>
      <datalist id="folio-palette">
        {colors.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {el && (
        <Floating
          anchor={el}
          close={() => setEl(null)}
          label="Farbpalette"
          className="popup color-chips"
        >
          <small>
            Farbe wählen · Rechtsklick entfernt eine persönliche Farbe
          </small>
          {colors.map((c) => (
            <button
              key={c}
              title={c}
              aria-label={c}
              style={{ background: c }}
              onClick={() => {
                Object.getOwnPropertyDescriptor(
                  HTMLInputElement.prototype,
                  "value",
                )!.set!.call(el, c);
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
                setEl(null);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                if (store.data.colors.includes(c))
                  void store.update("uncolor", { color: c }).catch(report);
              }}
            />
          ))}
        </Floating>
      )}
    </>
  );
}
export function PictureShelf({
  doc,
  store,
  insert,
  report,
}: {
  doc: Doc;
  store: Store;
  insert: (i: Picture) => void;
  report: (e: unknown) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null),
    [menu, setMenu] = useState<Picture | null>(null),
    [rename, setRename] = useState(false),
    [name, setName] = useState(""),
    input = useRef<HTMLInputElement>(null);
  function close() {
    setAnchor(null);
    setMenu(null);
    setRename(false);
  }
  async function add(files: File[]) {
    try {
      for (const f of files) {
        const { src } = await imageResource(f, doc);
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement("canvas"),
          ratio = Math.min(1, 100 / img.naturalWidth, 80 / img.naturalHeight);
        c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
        c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        await store.update("add", {
          src,
          name: f.name,
          w: img.naturalWidth,
          h: img.naturalHeight,
          thumb: c.toDataURL("image/png"),
        });
      }
    } catch (e) {
      report(e);
    }
  }
  return (
    <>
      <button
        className="tool"
        title="Zugefügte Bilder"
        onClick={(e) => {
          setAnchor(e.currentTarget);
          setMenu(null);
        }}
      >
        <Images />
        <span>Sammlung</span>
      </button>
      {anchor && (
        <Floating
          anchor={anchor}
          close={close}
          label="Zugefügte Bilder"
          className="popup picture-shelf"
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void add(Array.from(e.dataTransfer.files));
            }}
          >
            <header>
              <strong>Zugefügte Bilder</strong>
              <button
                title="Bilder zur Sammlung hinzufügen"
                onClick={() => input.current?.click()}
              >
                <Plus />
              </button>
            </header>
            <input
              type="file"
              ref={input}
              hidden
              multiple
              aria-label="Bilder zur Sammlung hinzufügen"
              accept={imageAccept}
              onChange={(e) => {
                void add(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            {!store.data.images.length && (
              <p>Bilder hierher ziehen oder mit + auswählen.</p>
            )}
            <div className="picture-grid">
              {store.data.images.map((i) => (
                <button
                  key={i.id}
                  title={i.name}
                  aria-label={i.name}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(pictureDrop, i.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onDragEnd={close}
                  onClick={() => {
                    insert(i);
                    close();
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setMenu(i);
                    setName(i.name);
                    setRename(false);
                  }}
                >
                  <img draggable={false} src={i.thumb} alt="" />
                  <small>{i.name}</small>
                </button>
              ))}
            </div>
            {menu && (
              <div className="picture-actions">
                {rename ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void store
                        .update("rename", { id: menu.id, name })
                        .catch(report);
                      setMenu(null);
                    }}
                  >
                    <input
                      autoFocus
                      aria-label="Bildname"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <button>Speichern</button>
                  </form>
                ) : (
                  <>
                    <button onClick={() => setRename(true)}>Umbenennen</button>
                    <button
                      onClick={() => {
                        void store
                          .update("remove", { id: menu.id })
                          .catch(report);
                        setMenu(null);
                      }}
                    >
                      Aus Sammlung entfernen
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </Floating>
      )}
    </>
  );
}
export async function pictureSource(store: Store, id: string) {
  return cleanMedia(String(await store.update("source", { id })));
}
