import { webTrial, readWebFile } from "./web-file";
import { Floating } from "./Floating";
import { useState, useEffect, type ReactNode } from "react";
import {
  FolderOpen,
  FolderPlus,
  FilePlus2,
  Star,
  Search,
  Upload,
  ChevronRight,
  Home,
  MoreHorizontal,
  FileDown,
  Clock3,
  Play,
} from "lucide-react";
import {
  type Doc,
  type Workspace,
  type Folder,
  uid,
  documentIds,
  reserveId,
  clone,
  blank,
  descendants,
  duplicateFolder,
} from "./model";
import { FittedSlide } from "./SlideView";
import { type Ask, Modal, IconButton } from "./ui";
import { verifiedDoc, readWorkspace } from "./validation";
import { exportProject, libraryPath, finderLibrary, icloudLibrary, hasEmergency, fullEntry } from "./storage";
export type LibraryLocation = {folder: string; search: string; view: "all" | "star" | "recent"};
interface Props {
  takeSlides: (from:Doc,ids:string[]) => void;
  pictures: ReactNode;
  location?: LibraryLocation;
  remember?: (location:LibraryLocation)=>void;
  templates: () => void;
  applications: () => void;
  external: boolean;
  flush: () => Promise<boolean>;
  w: Workspace;
  update: (fn: (w: Workspace) => Workspace) => void;
  close: () => void;
  open: (id: string, present?: LibraryLocation) => Promise<void>;
  ask: Ask;
  pdf: (d: Doc) => void;
  error: (e: unknown) => void;
}
export function Library({
  pictures, location: initial, remember, takeSlides,
  w,
  update,
  close,
  open,
  ask,
  pdf,
  error,
  external,
  templates,
  applications,
  flush,
}: Props) {
  const [folder, location] = useState(initial?.folder ?? ""),
    [search, setSearch] = useState(initial?.search ?? ""),
    [view, setView] = useState<LibraryLocation["view"]>(initial?.view ?? "all"),
    [menu, setMenu] = useState("");
  const [actionAnchor, setActionAnchor] = useState<HTMLElement | null>(null);
  const [source,setSource] = useState<Doc>();
  const [chosen,setChosen] = useState<string[]>([]);
  const [opening, setOpening] = useState("");
  async function show(id: string,present=false) {
    setOpening(id);
    try {
      await open(id,present ? {folder, search, view} : undefined);
    } finally {
      setOpening("");
    }
  }
  const current = w.folders.find((f) => f.id === folder);
  useEffect(()=>{if(folder&&!current){location("");return;}remember?.({folder,search,view});},[folder,!!current,search,view,remember]);
  const pathName = (f: Folder): string => {
    const parent = w.folders.find((p) => p.id === f.parent);
    return (parent ? pathName(parent) + " / " : "") + f.name;
  };
  const name = async (title: string, initial = "") =>
    (
      await ask(title, "Speichern", [{ name: "name", label: "Name", initial }])
    )?.name.trim();
  const enter = (f: string) => {
    location(f);
    setView("all");
    setSearch("");
    setMenu("");
  };
  async function target(exclude?: string) {
    const blocked = exclude ? descendants(w.folders, exclude) : new Set();
    return (
      await ask("Verschieben", "Verschieben", [
        {
          name: "folder",
          label: "Zielordner",
          initial: folder || "root",
          options: [
            { label: "Materialbibliothek", value: "root" },
            ...w.folders
              .filter((f) => !blocked.has(f.id))
              .map((f) => ({ value: f.id, label: pathName(f) })),
          ],
        },
      ])
    )?.folder;
  }
  const [copying, setCopying] = useState(false);
  async function reveal(type?:"folder"|"project",id?:string){
    try{
      if(await flush())await window.folioDesktop!.finder(type,id);
    }catch(e){error(e)}
  }
  async function manage(action: "open" | "backup" | "salvage" | "restore" | "transfer" | "create" | "icloud" | "local", startInCloud = false) {
    if (copying) return;
    if (action === "icloud" || action === "local") setCopying(true);
    try {
      if (!(await flush())) return;
      const path = await window.folioDesktop!.manage(action, startInCloud);
      if (!path) return;
      if (typeof path === "object") {
        const issues: string[] = [];
        const restored = await readWorkspace(path.workspace, issues);
        if (
          issues.length ||
          restored.entries.length !== path.workspace.entries.length
        )
          throw Error(
            "Sicherung enthält beschädigte Daten. Aktuelle Bibliothek bleibt geöffnet. " +
              issues.join(" · "),
          );
        await window.folioDesktop!.restored(path.token);
        locationReload();
        return;
      }
      if (action === "backup")
        error("Sicherung geprüft und gespeichert · " + path);
      else if (action === "salvage")
        error(
          "Lesbare Materialien und beschädigte Originale gesondert gesichert · " +
            path,
        );
      else locationReload();
    } catch (e) {
      error(e);
    } finally {
      setCopying(false);
    }
  }
  const locationReload = () => window.location.reload();
  const insert = (d: Doc) =>
    update((s) => ({
      ...s,
      entries: [
        ...s.entries,
        { doc: d, folder, favorite: false, touched: Date.now() },
      ],
    }));
  async function action(d: Doc, a: string) {
    setMenu("");
    if (a === "copy") {
      const n = await name("Präsentation duplizieren", d.name + " – Kopie");
      if (n) {
        const source = await fullEntry(
          w.entries.find((e) => e.doc.id === d.id)!,
        );
        insert({
          ...clone(source.doc),
          id: reserveId(documentIds(source.doc)),
          name: n,
        });
      }
    }
    if (a === "rename") {
      const n = await name("Präsentation umbenennen", d.name);
      if (n)
        update((s) => ({
          ...s,
          entries: s.entries.map((e) =>
            e.doc.id === d.id ? { ...e, doc: { ...e.doc, name: n } } : e,
          ),
        }));
    }
    if (a === "move") {
      const f = await target();
      if (f)
        update((s) => ({
          ...s,
          entries: s.entries.map((e) =>
            e.doc.id === d.id ? { ...e, folder: f === "root" ? "" : f } : e,
          ),
        }));
    }
    if (
      a === "delete" &&
      (await ask("Präsentation löschen?", "Löschen", [], d.name))
    ) {
      const other =
        w.active === d.id
          ? w.entries.find((e) => !e.doc.template && e.doc.id !== d.id)
          : undefined;
      const next = other?.deferred ? await fullEntry(other) : undefined;
      update((s) => {
        let entries = s.entries
          .map((e) => (e.doc.id === next?.doc.id ? next : e))
          .filter((e) => e.doc.id !== d.id);
        if (!entries.some((e) => !e.doc.template))
          entries = [
            ...entries,
            { doc: blank(), folder: "", favorite: false, touched: Date.now() },
          ];
        return {
          ...s,
          entries,
          active:
            s.active === d.id
              ? entries.find((e) => !e.doc.template)!.doc.id
              : s.active,
        };
      });
    }
  }
  async function folderAction(a: string) {
    if (!current) return;
    if(a==="finder")return reveal("folder",current.id);
    if (a === "copy") {
      const n = await name("Ordner duplizieren", current.name + " – Kopie");
      if (n) {
        const ids = descendants(w.folders, folder);
        const sources = new Map<string, (typeof w.entries)[number]>();
        for (const e of w.entries)
          if (e.deferred && ids.has(e.folder))
            sources.set(e.doc.id, await fullEntry(e));
        update((s) => {
          const out = duplicateFolder(
            { ...s, entries: s.entries.map((e) => sources.get(e.doc.id) ?? e) },
            folder,
            n,
          );
          return {
            ...out,
            entries: [...s.entries, ...out.entries.slice(s.entries.length)],
          };
        });
      }
    }
    if (a === "rename") {
      const n = await name("Ordner umbenennen", current.name);
      if (n)
        update((s) => ({
          ...s,
          folders: s.folders.map((f) =>
            f.id === folder ? { ...f, name: n } : f,
          ),
        }));
    }
    if (a === "move") {
      const p = await target(folder);
      if (p)
        update((s) => ({
          ...s,
          folders: s.folders.map((f) =>
            f.id === folder ? { ...f, parent: p === "root" ? "" : p } : f,
          ),
        }));
    }
    if (
      a === "delete" &&
      (await ask(
        "Ordner auflösen?",
        "Ordner auflösen",
        [],
        "Präsentationen und Unterordner werden in den übergeordneten Ordner verschoben.",
      ))
    ) {
      update((s) => ({
        ...s,
        folders: s.folders
          .filter((f) => f.id !== folder)
          .map((f) =>
            f.parent === folder ? { ...f, parent: current.parent } : f,
          ),
        entries: s.entries.map((e) =>
          e.folder === folder ? { ...e, folder: current.parent } : e,
        ),
      }));
      enter(current.parent);
    }
  }
  async function recover(id: string) {
    try {
      const versions = await window.folioDesktop!.versions(id);
      if (!versions.length) {
        error("Für dieses Projekt liegt noch keine lokale Sicherung vor.");
        return;
      }
      const choice = await ask(
        "Projektstand wiederherstellen",
        "Als Kopie öffnen",
        [
          {
            name: "revision",
            label: "Gesicherter Stand",
            initial: versions[0].key,
            options: versions.map((v) => ({
              value: v.key,
              label:
                new Date(v.time).toLocaleString("de-DE") +
                " · " +
                v.key.slice(0, 8),
            })),
          },
        ],
      );
      if (choice) {
        const d = await verifiedDoc(
          await window.folioDesktop!.recover(id, choice.revision),
        );
        d.id = reserveId(documentIds(d));
        d.name += " – Wiederherstellung";
        insert(d);
        open(d.id);
      }
    } catch (err) {
      error(err);
    }
  }
  const entries = w.entries
    .filter(
      (e) =>
        !e.doc.template &&
        e.doc.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) &&
        (view === "star"
          ? e.favorite
          : view === "recent" || !!search || e.folder === folder),
    )
    .sort((a, b) =>
      view === "recent"
        ? b.touched - a.touched
        : a.doc.name.localeCompare(b.doc.name),
    );
  if (copying) return <Modal title="Materialbibliothek" close={() => {}}>
    <p role="status">Die gesamte Bibliothek wird kopiert und geprüft. Bitte Folio geöffnet lassen.</p>
  </Modal>;
  if (source) return <Modal title="Folien übernehmen" close={()=>setSource(undefined)} wide>
    <div className="library-tools">
      <button onClick={()=>setSource(undefined)}>Zurück</button>
      <button onClick={()=>setChosen(chosen.length === source.slides.length ? [] : source.slides.map(s=>s.id))}>
        {chosen.length === source.slides.length ? "Auswahl aufheben" : "Alle auswählen"}
      </button>
      <button className="primary" disabled={!chosen.length} onClick={()=>takeSlides(source,chosen)}>
        Einfügen ({chosen.length})
      </button>
    </div>
    <div className="take-slides">
      {source.slides.map((s,i)=><button key={s.id} aria-pressed={chosen.includes(s.id)}
        onClick={()=>setChosen(a=>a.includes(s.id)?a.filter(id=>id!==s.id):[...a,s.id])}>
        <FittedSlide doc={source} slide={s}/>
        <span>{i+1} · {s.name}</span>
      </button>)}
    </div>
  </Modal>;
  return (
    <Modal title="Materialbibliothek" close={close} wide>
      <div className="library-tools">
        <button onClick={templates}>Eigene Vorlagen</button>
        {pictures}
        {window.folioDesktop?.apps && (
          <button onClick={applications}>Anwendungen</button>
        )}
        <label className="search">
          <Search />
          <input
            placeholder="Präsentationen suchen"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button
          onClick={async () => {
            const n = await name("Neuer Ordner");
            if (n)
              update((s) => ({
                ...s,
                folders: [...s.folders, { id: uid(), name: n, parent: folder }],
              }));
          }}
        >
          <FolderPlus />
          Ordner
        </button>
        <label className="button">
          <Upload />
          Importieren
          <input
            type="file"
            hidden
            accept={webTrial()?undefined:".folio,application/json"}
            onChange={async (e) => {
              const field = e.currentTarget;
              const f = field.files?.[0];
              if (!f) return;
              try {
                if(webTrial()){
                  const doc=await readWebFile(f);
                  if(w.entries.some(e=>e.doc.id===doc.id))doc.id=reserveId(documentIds(doc));
                  insert(doc);
                  if(doc.template)templates();else await open(doc.id);
                  field.value="";
                  return;
                }
                const head = new Uint8Array(await f.slice(0, 2).arrayBuffer());
                const packed = head[0] === 80 && head[1] === 75;
                if (packed && !window.folioDesktop?.apps)
                  throw Error(
                    "Ein Projekt mit gebündelten Anwendungen bitte in der Desktopfassung öffnen.",
                  );
                const d = await verifiedDoc(
                  packed
                    ? await window.folioDesktop!.apps.project(f)
                    : JSON.parse(await f.text()),
                );
                insert(
                  w.entries.some((e) => e.doc.id === d.id)
                    ? { ...d, id: reserveId(documentIds(d)) }
                    : d,
                );
              } catch (err) {
                error(err);
              }
              field.value = "";
            }}
          />
        </label>
        <button
          className="primary"
          onClick={async () => {
            const result=await ask("Neue Präsentation","Speichern",[
              {name:"name",label:"Name",initial:"Neue Präsentation"},
              {name:"format",label:"Arbeitsfläche",initial:"standard",options:[
                {value:"standard",label:"Präsentation (16:9)"},{value:"board",label:"Große Tafel (doppelte Breite und Höhe)"},
              ]},
            ]);
            const n=result?.name.trim();
            if (n) {
              const d = blank(n);
              if(result?.format==="board"){d.width=2560;d.height=1440;d.slides[0].name="Tafel";}
              insert(d);
              open(d.id);
            }
          }}
        >
          <FilePlus2 />
          Neu
        </button>
      </div>
      {window.folioDesktop?.manage && (
        <details className="storage-options">
          <summary>
            Bibliotheksordner und Sicherungen · {icloudLibrary ? "iCloud Drive aktiv" : "iCloud Drive einrichten"}
            {external ? " · Änderungen verfügbar" : ""}
          </summary>
          <section aria-label="Bibliotheksspeicherort" className="location-options">
            <button type="button" className="library-cloud" role="switch" aria-checked={icloudLibrary}
              onClick={() => manage(icloudLibrary ? "local" : "icloud")}>
              <span aria-hidden="true" />
              Gesamte Folio-Bibliothek automatisch in iCloud speichern
            </button>
            <small>{icloudLibrary
              ? "Aktiv. Beim Ausschalten übernimmt Folio den aktuellen Stand in einen neuen lokalen Ordner. Die iCloud-Kopie bleibt erhalten."
              : "Beim Einschalten kopiert Folio alle Materialien nach iCloud Drive in einen neuen Ordner „Folio“ und speichert dort weiter. Der bisherige Ordner bleibt erhalten."}</small>
            <small>macOS synchronisiert die Dateien. Immer nur auf einem Gerät bearbeiten und vor dem Wechsel die Synchronisierung abwarten.</small>
            <strong>Bibliotheksspeicherort</strong>
            <button onClick={()=>reveal()}>Bibliothek im Finder öffnen</button>
            <small>{libraryPath}</small>
            <div>
              <button onClick={()=>manage("transfer")}>Bibliothek übernehmen</button>
              <button onClick={() => manage("open")} title="Vorhandene Bibliothek öffnen">Ordner wechseln</button>
              <button onClick={()=>manage("create")}>Neue leere Bibliothek</button>
              <button onClick={()=>manage("open", true)}>Vorhandene iCloud-Bibliothek öffnen</button>
            </div>
            <small>„Bibliothek übernehmen“ kopiert den Bestand in einen selbst gewählten Ordner. „Ordner wechseln“ öffnet eine vorhandene Bibliothek.</small>
            {hasEmergency&&<button onClick={async()=>{try{if(await window.folioDesktop!.emergency())error("Separate Kopie gespeichert.")}catch(e){error(e)}}}>Notfallkopie sichern</button>}
          </section>
          <div>
            <button onClick={() => manage("backup")}>Bibliothek sichern</button>
            <button onClick={() => manage("salvage")}>
              Beschädigte Originale bergen
            </button>
            <button
              onClick={async () => {
                try {
                  const items = await window.folioDesktop!.catalog();
                  if (!items.length) {
                    error("Keine lokalen Projektstände gefunden.");
                    return;
                  }
                  const choice = await ask("Lokale Projektstände", "Weiter", [
                    {
                      name: "id",
                      label: "Projekt",
                      initial: items[0].id,
                      options: items.map((i) => ({
                        value: i.id,
                        label: i.name,
                      })),
                    },
                  ]);
                  if (choice) await recover(choice.id);
                } catch (e) {
                  error(e);
                }
              }}
            >
              Lokale Projektstände
            </button>
            <button onClick={() => manage("restore")}>
              Sicherung wiederherstellen
            </button>
            <button
              onClick={async () => {
                if (await flush()) locationReload();
              }}
            >
              Dateien neu einlesen
            </button>
          </div>
        </details>
      )}
      <div className="lib-tabs">
        {[
          ["all", "Alle", Home],
          ["star", "Favoriten", Star],
          ["recent", "Zuletzt geöffnet", Clock3],
        ].map(([v, l, I]) => {
          const Icon = I as typeof Star;
          return (
            <button
              key={String(v)}
              className={v === view ? "chosen" : ""}
              onClick={() => setView(v as typeof view)}
            >
              <Icon />
              {String(l)}
            </button>
          );
        })}
      </div>
      {view === "all" && !search && (
        <>
          <div className="folder-path">
            <button onClick={() => enter(current?.parent ?? "")}>
              <FolderOpen />
              {current ? pathName(current) : "Alle Materialien"}
            </button>
            {current && (
              <select
                aria-label="Ordneraktionen"
                value=""
                onChange={(e) => void folderAction(e.target.value).catch(error)}
              >
                <option value="">Ordner verwalten</option>
                {finderLibrary&&<option value="finder">Im Finder anzeigen</option>}
                <option value="copy">Duplizieren</option>
                <option value="rename">Umbenennen</option>
                <option value="move">Verschieben</option>
                <option value="delete">Auflösen</option>
              </select>
            )}
          </div>
          <div className="folder-list">
            {w.folders
              .filter((f) => f.parent === folder)
              .map((f) => (
                <button key={f.id} onClick={() => enter(f.id)}>
                  <FolderOpen />
                  {f.name}
                  <ChevronRight />
                </button>
              ))}
          </div>
        </>
      )}
      <div className="library-list">
        {entries.map((e) => (
          <article key={e.doc.id}>
            <button
              className="lib-preview"
              style={{ aspectRatio: e.doc.width / e.doc.height }}
              disabled={!!opening}
              onClick={() => void show(e.doc.id)}
              aria-label={e.doc.name + " öffnen"}
            >
              {e.deferred?.preview ? (
                <img
                  alt=""
                  loading="lazy"
                  src={e.deferred.preview}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                />
              ) : (
                <FittedSlide doc={e.doc} slide={e.doc.slides[0]} />
              )}
            </button>
            <div className="lib-name">
              <button disabled={!!opening} onClick={() => void show(e.doc.id)}>
                {e.doc.name}
                {opening === e.doc.id ? " …" : ""}
              </button>
              <small>
                {e.deferred?.count ?? e.doc.slides.length} Folien ·{" "}
                {new Date(e.touched).toLocaleDateString("de-DE")}
              </small>
            </div>
            <IconButton title="Direkt präsentieren" disabled={!!opening} onClick={()=>void show(e.doc.id,true)}><Play/></IconButton>
            <IconButton
              title="Favorit"
              active={e.favorite}
              onClick={() =>
                update((s) => ({
                  ...s,
                  entries: s.entries.map((a) =>
                    a.doc.id === e.doc.id ? { ...a, favorite: !a.favorite } : a,
                  ),
                }))
              }
            >
              <Star />
            </IconButton>
            <IconButton
              title="Als PDF exportieren"
              onClick={() =>
                void fullEntry(e)
                  .then((v) => pdf(v.doc))
                  .catch(error)
              }
            >
              <FileDown />
            </IconButton>
            <IconButton
              title="Projektaktionen"
              onClick={(ev) => {
                setActionAnchor(ev.currentTarget);
                setMenu(menu === e.doc.id ? "" : e.doc.id);
              }}
            >
              <MoreHorizontal />
            </IconButton>
            {menu === e.doc.id && actionAnchor && (
              <Floating
                className="popup lib-actions"
                anchor={actionAnchor}
                close={() => setMenu("")}
                label="Projektaktionen"
              >
                <button
                  onClick={() => void action(e.doc, "rename").catch(error)}
                >
                  Umbenennen
                </button>
                <button onClick={() => void action(e.doc, "copy").catch(error)}>
                  Duplizieren
                </button>
                {e.doc.id !== w.active && <button onClick={async ()=>{
                  setMenu("");
                  try {
                    if(!await flush()) return;
                    setChosen([]);
                    setSource((await fullEntry(e)).doc);
                  } catch(err){error(err)}
                }}>Folien übernehmen</button>}
                {window.folioDesktop?.finder&&<button onClick={()=>reveal("project",e.doc.id)}>Im Finder anzeigen</button>}
                <button onClick={() => void action(e.doc, "move").catch(error)}>
                  Verschieben
                </button>
                <button
                  onClick={() =>
                    void fullEntry(e)
                      .then((v) => exportProject(v.doc))
                      .catch(error)
                  }
                >
                  Projekt exportieren
                </button>
                {window.folioDesktop?.versions && (
                  <button
                    onClick={async () => {
                      await recover(e.doc.id);
                    }}
                  >
                    Früheren Stand öffnen
                  </button>
                )}
                <button
                  onClick={() => void action(e.doc, "delete").catch(error)}
                >
                  Löschen
                </button>
              </Floating>
            )}
          </article>
        ))}
      </div>
      {!entries.length && <p>Keine Präsentationen in dieser Auswahl.</p>}
    </Modal>
  );
}
