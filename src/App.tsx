import { Applications } from "./Applications";
import { pilotMode } from "./scorm";
import { flushSync } from "react-dom";
import { Filmstrip } from "./Filmstrip";
import { LayerButtons } from "./LayerButtons";
import { ContextMenu } from "./ContextMenu";
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  ChevronRight,
  ChevronLeft,
  PanelBottomOpen,
  PanelRightOpen,
  Plus,
  Minus,
  Play,
  FolderOpen,
  Check,
  Undo2,
  Redo2,
  MoreHorizontal,
  Type,
  Shapes,
  Image as ImageIcon,
  Timer,
  FileDown,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  StickyNote,
  Monitor,
  CheckCheck,
  Keyboard,
  PanelRightClose,
  LogOut,
  Maximize2,
  Square,
  Triangle,
  Circle,
  ArrowRight,
  Download,
  FileText,
} from "lucide-react";
import {
  type Doc,
  type Workspace,
  type Item,
  type Shape,
  uid,
  item,
  placeItem,
  slideNumbers,
} from "./model";
import { dataUrl, exportProject, cleanHTML } from "./storage";
import { SlideSurface } from "./SlideView";
import { useStudio } from "./useStudio";
import { Inspector, shapeNames } from "./Inspector";
import { cleanMedia, startupIssues } from "./storage";
import { Library } from "./Library";
import {
  Modal,
  IconButton,
  Brand,
  FormDialog,
  type Field,
  type Ask,
} from "./ui";
import { Presenter } from "./Presenter";
import { printReady, openPDF, importPages } from "./pdf";
export function App({ initial }: { initial: Workspace }) {
  const st = useStudio(initial);
  const {
    w,
    live,
    doc,
    clocks,
    index,
    s,
    it,
    selected,
    editing,
    go,
    action,
    report,
  } = st;
  const [applications, setApplications] = useState<"insert" | "manage" | null>(
      null,
    ),
    [generation, setGeneration] = useState<Record<string, number>>({}),
    [maxApp, setMaxApp] = useState("");
  const [library, setLibrary] = useState(false),
    [tools, setTools] = useState(false),
    [nav, setNav] = useState(true),
    [props, setProps] = useState<boolean | null>(null),
    [snap, setSnap] = useState(true),
    [notes, setNotes] = useState(false),
    [menu, setMenu] = useState(""),
    [exit, setExit] = useState(false),
    [keys, setKeys] = useState(false),
    [zoom, setZoom] = useState(1),
    [presenter, setPresenter] = useState<Window | null>(null),
    [busy, setBusy] = useState(""),
    [print, setPrint] = useState<{ doc: Doc; pages: number[] } | null>(null);
  const [request, setRequest] = useState<{
    title: string;
    action: string;
    fields: Field[];
    detail?: string;
    done: (v: Record<string, string> | null) => void;
  } | null>(null);
  const ask: Ask = (title, action, fields = [], detail) =>
    new Promise((done) => setRequest({ title, action, fields, detail, done }));
  const [fitScale, setFitScale] = useState(1),
    area = useRef<HTMLDivElement>(null),
    images = useRef<HTMLInputElement>(null),
    pdfFile = useRef<HTMLInputElement>(null),
    printRoot = useRef<HTMLDivElement>(null);
  const liveMode = !!live;
  const [external, setExternal] = useState(false);
  useEffect(() => {
    if (startupIssues.length) report(startupIssues.splice(0).join("\n"));
    const api = window.folioDesktop;
    if (!api?.changed) return;
    let active = true;
    async function check() {
      try {
        const changed = await api!.changed();
        if (active) setExternal(changed);
      } catch (e) {
        if (active) report(e);
      }
    }
    const timer = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);

  const [tablet, setTablet] = useState(window.innerWidth < 1040);
  useEffect(() => {
    const m = matchMedia("(max-width: 1039px)");
    const cb = () => setTablet(m.matches);
    m.addEventListener("change", cb);
    return () => m.removeEventListener("change", cb);
  }, []);
  const showProps = liveMode ? tools : (props ?? !tablet);
  const [context, setContext] = useState<{
    type: "item" | "slide";
    hits: string[];
    x: number;
    y: number;
  } | null>(null);
  function openContext(type: "item" | "slide", x: number, y: number) {
    setMenu("");
    const hits = [
      ...new Set(
        document
          .elementsFromPoint(x, y)
          .map(
            (el) => el.closest<HTMLElement>(".paper [data-item]")?.dataset.item,
          )
          .filter((id): id is string => !!id),
      ),
    ];
    setContext({ type, x, y, hits });
  }
  function contextAction(a: string) {
    action(a);
    setContext(null);
  }
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () =>
      setFitScale(
        Math.max(
          0.01,
          Math.min(el.clientWidth / doc.width, el.clientHeight / doc.height),
        ),
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc.width, doc.height, liveMode]);
  useEffect(() => {
    if (!menu) return;
    const handler = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".popup-host")) setMenu("");
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [menu]);
  const pop = (n: string) => setMenu(menu === n ? "" : n);
  function reveal() {
    setTools((v) => !v);
    setMenu("");
    st.clear();
  }
  function present() {
    setLibrary(false);
    setMenu("");
    setTools(false);

    st.begin();
    if (!document.fullscreenElement)
      document.documentElement.requestFullscreen?.().catch(() => {});
  }
  async function finish(result: "apply" | "discard" | "copy") {
    let name: string | undefined;
    if (result === "copy") {
      const r = await ask("Unterrichtsfassung speichern", "Speichern", [
        {
          name: "name",
          label: "Name der Unterrichtsfassung",
          initial: doc.name + " – Unterrichtsfassung",
        },
      ]);
      if (!r) return;
      name = r.name;
    }
    if (pilotMode()) {
      location.reload();
      return;
    }
    st.finish(result, name);
    setPresenter(null);
    setExit(false);
    setTools(false);
    setMenu("");

    if (document.fullscreenElement)
      await document.exitFullscreen().catch(() => {});
  }
  function refView() {
    if (presenter && !presenter.closed) {
      presenter.focus();
      return;
    }
    const win = window.open(
      "about:blank",
      "folio-referent",
      "popup,width=920,height=680",
    );
    if (win) setPresenter(win);
    else report("Das Referentenfenster konnte nicht geöffnet werden.");
  }
  function add(kind: Item["kind"], shape?: Shape) {
    const obj = item(kind, {
      x: Math.round(doc.width * 0.16),
      y: Math.round(doc.height * 0.22),
      ...(shape ? { shape } : {}),
      ...(["line", "arrow"].includes(shape ?? "")
        ? { h: 32, strokeWidth: 5 }
        : {}),
    });
    st.editSlide((s) => s.items.push(placeItem(obj, s, doc)));
    st.selectIds([obj.id]);
    setMenu("");
    if (kind === "text") st.setEditing(obj.id);
  }
  async function importImages(files: File[], background = false) {
    if (!files.length) return;
    try {
      const assets: Record<string, string> = {},
        items: Item[] = [];
      for (const file of files) {
        if (
          !["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(
            file.type,
          )
        )
          throw Error("Bitte PNG, JPG, WebP oder SVG auswählen.");
        const src = cleanMedia(await dataUrl(file)),
          img = new Image();
        img.src = src;
        await img.decode();
        const scale = Math.min(
          1,
          (doc.width * 0.7) / img.naturalWidth,
          (doc.height * 0.7) / img.naturalHeight,
        );
        const id = uid();
        assets[id] = src;
        items.push(
          item("image", {
            asset: id,
            w: img.naturalWidth * scale,
            h: img.naturalHeight * scale,
            x: 80 + items.length * 20,
            y: 80 + items.length * 20,
          }),
        );
      }
      st.change((d) => {
        Object.assign(d.media, assets);
        const target = d.slides.find((sl) => sl.id === s.id);
        if (!target) throw Error("Die Zielfolie ist nicht mehr geöffnet.");
        if (background) target.bgAsset = items[0].asset;
        else target.items.push(...items);
      });
      if (background) st.clear();
      else st.selectIds(items.map((i) => i.id));
    } catch (e) {
      report(e);
    }
  }
  async function importPDF(file: File) {
    let pdf;
    try {
      setBusy("PDF wird gelesen …");
      pdf = await openPDF(file);
      setBusy("");
      const answer = await ask(
        "PDF importieren",
        "Importieren",
        [
          {
            name: "pages",
            label: "Seiten (leer für alle)",
            initial: "",
            optional: true,
          },
          {
            name: "as",
            label: "Einfügen als",
            initial: "slides",
            options: [
              { value: "slides", label: "Neue Folien" },
              { value: "items", label: "Elemente auf dieser Folie" },
            ],
          },
        ],
        file.name + " · " + pdf.numPages + " Seiten",
      );
      if (!answer) return;
      setBusy("PDF-Seiten werden importiert …");
      const asItems = answer.as === "items";
      const result = await importPages(
        pdf,
        file.name,
        answer.pages,
        doc,
        asItems,
      );
      st.change((d) => {
        Object.assign(d.media, result.media);
        d.slides[index].items.push(...result.items);
        d.slides.splice(index + 1, 0, ...result.slides);
      });
      if (!asItems) go(index + 1);
    } catch (e) {
      report(e);
    } finally {
      setBusy("");
      await pdf?.destroy();
    }
  }
  async function exportPDF(d: Doc) {
    setMenu("");
    const r = await ask(
      "Als PDF exportieren",
      "Exportieren",
      [{ name: "pages", label: "Folien (leer für alle)", optional: true }],
      d.name + " · " + d.slides.length + " Folien",
    );
    if (!r) return;
    try {
      const pages = slideNumbers(r.pages, d.slides.length);
      async function render(document: Doc, indices: number[]) {
        flushSync(() => setPrint({ doc: document, pages: indices }));
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        if (!printRoot.current)
          throw Error("Druckansicht konnte nicht aufgebaut werden.");
        await printReady(printRoot.current);
      }
      const api = window.folioDesktop;
      if (
        api?.printLayers &&
        d.slides.some((sl) => sl.items.some((it) => it.pdfAsset))
      ) {
        let bytes: Uint8Array | undefined;
        try {
          const { planPrint, compose } = await import("./pdf-compose");
          const plan = planPrint(d, pages);
          // Each DOM slice contains the resolved stack, including inherited items.
          const slices = plan.slices.map((sl) => ({
            ...sl,
            items: sl.items.map((it) => ({ ...it, global: false })),
          }));
          await render(
            { ...d, slides: slices },
            slices.map((_, i) => i),
          );
          bytes = await compose(d, plan, await api.printLayers());
        } catch (error) {
          await render(d, pages);
          report(
            "Diese PDF-Auswahl verwendet für importierte Seiten die hochauflösende Vorschau." +
              (error instanceof Error ? " " + error.message : ""),
          );
        }
        await api.savePDF(d.name, bytes);
      } else {
        await render(d, pages);
        if (api) await api.savePDF(d.name);
        else window.print();
      }
    } catch (e) {
      report(e);
    } finally {
      setPrint(null);
    }
  }
  async function slideAction(a: string) {
    setContext(null);
    setMenu("");
    if (a === "copy") st.newSlide(true);
    if (
      a === "delete" &&
      doc.slides.length > 1 &&
      (await ask("Folie löschen?", "Löschen", [], "Folie " + (index + 1)))
    ) {
      st.change((d) => d.slides.splice(index, 1));
      go(Math.min(index, doc.slides.length - 2));
    }
    if (a === "up" || a === "down") {
      const to = index + (a === "up" ? -1 : 1);
      if (to >= 0 && to < doc.slides.length) {
        st.change((d) => {
          d.slides.splice(to, 0, d.slides.splice(index, 1)[0]);
        });
        go(to);
      }
    }
  }
  function format(cmd: string) {
    if (editing) {
      document.execCommand(cmd);
      return;
    }
    if (!it || it.locked) return;
    const html = it.html ?? "";
    const tag = (
      {
        bold: "b",
        italic: "i",
        underline: "u",
        insertUnorderedList: "ul",
      } as Record<string, string>
    )[cmd];
    if (!tag) return;
    const open = "<" + tag + ">",
      close = "</" + tag + ">";
    let next =
      html.startsWith(open) && html.endsWith(close)
        ? html.slice(open.length, -close.length)
        : open + (tag === "ul" ? "<li>" + html + "</li>" : html) + close;
    st.patch({ html: cleanHTML(next) });
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        request ||
        library ||
        exit ||
        keys ||
        busy ||
        document.querySelector("dialog[open]")
      )
        return;
      const target = e.target as HTMLElement;
      if (context || target.closest(".context-menu")) return;
      if (target.closest("button") && (e.key === " " || e.key === "Enter"))
        return;
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      ) {
        if (e.key === "Escape") target.blur();
        return;
      }
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        go(e.key === "Home" ? 0 : doc.slides.length - 1);
        return;
      }
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase();
      if (liveMode && e.key === "Escape") {
        e.preventDefault();
        setExit(true);
        return;
      }
      if (liveMode && k === "t" && !cmd) {
        e.preventDefault();
        reveal();
        return;
      }
      if (!liveMode && e.key === "F5") {
        e.preventDefault();
        present();
        return;
      }
      if (e.key === "Escape") {
        st.clear();
        setMenu("");
        return;
      }
      if (cmd && ["z", "y", "d", "c", "v", "a"].includes(k)) {
        e.preventDefault();
        if (k === "z" || k === "y") st.undo(e.shiftKey || k === "y");
        else if (k === "a")
          st.selectIds(st.stack.filter((i) => !i.hidden).map((i) => i.id));
        else
          action(
            (
              { d: "duplicate", c: "copy", v: "paste" } as Record<
                string,
                string
              >
            )[k],
          );
        return;
      }
      if (selected.length) {
        if (["Backspace", "Delete"].includes(e.key)) {
          e.preventDefault();
          action("delete");
          return;
        }
        if (e.key === "Enter" && it?.kind === "text" && !it.locked) {
          e.preventDefault();
          st.setEditing(it.id);
          return;
        }
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          st.move(
            (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) *
              step,
            (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0) * step,
          );
          return;
        }
      }
      if (
        ["ArrowRight", "PageDown", "ArrowLeft", "PageUp"].includes(e.key) ||
        (liveMode && e.key === " " && target.tagName !== "BUTTON")
      ) {
        e.preventDefault();
        go(index + (["ArrowLeft", "PageUp"].includes(e.key) ? -1 : 1));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const edit = {
    selected,
    select: st.select,
    clear: st.clear,
    move: st.move,
    resize: (id: string, w: number, h: number) =>
      st.editElements((items) => {
        const i = items.find((i) => i.id === id);
        if (i && !i.locked) Object.assign(i, { w, h });
      }),
    text: st.editText,
    editing,
    setEditing: st.setEditing,
    menu: (id: string, x: number, y: number) => {
      if (!selected.includes(id)) st.select(id);
      openContext("item", x, y);
    },
    snap,
  };
  const scale = fitScale * (liveMode ? 1 : zoom);
  const fileActions = (
    <>
      {" "}
      <button onClick={() => exportPDF(doc)}>
        <FileDown />
        PDF exportieren
      </button>
      <button
        onClick={() => {
          void exportProject(doc).catch(report);
          setMenu("");
        }}
      >
        <Download />
        Projekt exportieren
      </button>
    </>
  );
  const slideMenu = (
    <div className="slide-actions">
      <button onClick={() => slideAction("copy")}>
        <Copy />
        Folie duplizieren
      </button>
      <button disabled={!index} onClick={() => slideAction("up")}>
        <ArrowUp />
        Nach links
      </button>
      <button
        disabled={index === doc.slides.length - 1}
        onClick={() => slideAction("down")}
      >
        <ArrowDown />
        Nach rechts
      </button>
      <button
        disabled={doc.slides.length === 1}
        onClick={() => slideAction("delete")}
      >
        <Trash2 />
        Folie löschen
      </button>
    </div>
  );
  const toolBar = (
    <div className="insert-tools" role="toolbar" aria-label="Element einfügen">
      <button
        className="tool"
        title="Text hinzufügen"
        onClick={() => add("text")}
      >
        <Type />
        <span>Text</span>
      </button>
      <div className="popup-host">
        <button
          className="tool"
          title="Form hinzufügen"
          onClick={() => pop("shapes")}
        >
          <Shapes />
          <span>Form</span>
        </button>
        {menu === "shapes" && (
          <div className="popup shape-popup">
            {Object.entries(shapeNames).map(([v, n]) => (
              <button key={v} onClick={() => add("shape", v as Shape)}>
                {v === "ellipse" ? (
                  <Circle />
                ) : v === "triangle" ? (
                  <Triangle />
                ) : v === "arrow" ? (
                  <ArrowRight />
                ) : v === "line" ? (
                  <Minus />
                ) : (
                  <Square />
                )}
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        className="tool"
        title="Bild importieren"
        onClick={() => images.current?.click()}
      >
        <ImageIcon />
        <span>Bild</span>
      </button>
      <button
        className="tool"
        title="Countdown hinzufügen"
        onClick={() => add("timer")}
      >
        <Timer />
        <span>Timer</span>
      </button>
      {window.folioDesktop?.apps && (
        <button
          className="tool"
          title="Anwendung einfügen"
          onClick={() => setApplications("insert")}
        >
          <Square />
          <span>Anwendung</span>
        </button>
      )}
      <button
        className="tool"
        title="PDF importieren"
        onClick={() => pdfFile.current?.click()}
      >
        <FileText />
        <span>PDF</span>
      </button>
    </div>
  );
  return (
    <>
      <div
        className={"studio " + (liveMode ? "live" : "editor")}
        data-mode={liveMode ? "live" : "editor"}
      >
        {!liveMode && (
          <header className="appbar">
            <Brand />
            <i className="divider" />
            <button className="breadcrumb" onClick={() => setLibrary(true)}>
              <FolderOpen />
              Materialbibliothek
            </button>
            {external && (
              <button
                className="sync-notice"
                onClick={async () => {
                  if (await st.flush()) window.location.reload();
                }}
              >
                Dateiänderungen laden
              </button>
            )}
            <ChevronRight className="crumb-sep" />
            <button
              className="crumb-doc"
              title="Präsentation umbenennen"
              onClick={async () => {
                const r = await ask("Präsentation umbenennen", "Speichern", [
                  { name: "name", label: "Name", initial: doc.name },
                ]);
                if (r) st.change((d) => (d.name = r.name.trim()));
              }}
            >
              {doc.name}
            </button>
            <div className="header-end">
              {st.saved.includes("fehl") ? (
                <button
                  className="save-status error"
                  onClick={() => void st.flush()}
                >
                  {st.saved}
                </button>
              ) : (
                <span
                  className="save-mark"
                  title={st.saved}
                  aria-label={st.saved}
                >
                  <CheckCheck />
                </span>
              )}
              {!nav && (
                <IconButton
                  title="Foliennavigation einblenden"
                  onClick={() => setNav(true)}
                >
                  <PanelBottomOpen />
                </IconButton>
              )}
              {!showProps && (
                <IconButton
                  title="Seitenleiste einblenden"
                  onClick={() => setProps(true)}
                >
                  <PanelRightOpen />
                </IconButton>
              )}
              <i className="divider" />
              <button className="primary present-btn" onClick={present}>
                <Play fill="currentColor" />
                Live präsentieren
              </button>
              <div className="popup-host">
                <IconButton title="Mehr" onClick={() => pop("more")}>
                  <MoreHorizontal />
                </IconButton>
                {menu === "more" && (
                  <div className="popup main-menu">
                    <button
                      disabled={!st.history.current.past.length}
                      onClick={() => {
                        st.undo();
                        setMenu("");
                      }}
                    >
                      <Undo2 />
                      Rückgängig
                    </button>
                    <button
                      disabled={!st.history.current.future.length}
                      onClick={() => {
                        st.undo(true);
                        setMenu("");
                      }}
                    >
                      <Redo2 />
                      Wiederholen
                    </button>
                    {fileActions}
                    <button
                      onClick={() => {
                        setNotes(!notes);
                        setMenu("");
                      }}
                    >
                      <StickyNote />
                      Notizen
                    </button>
                    <button
                      onClick={() => {
                        setKeys(true);
                        setMenu("");
                      }}
                    >
                      <Keyboard />
                      Tastenkürzel
                    </button>
                    <label className="toggle menu-toggle">
                      Ausrichtungshilfen
                      <input
                        type="checkbox"
                        checked={snap}
                        onChange={(e) => setSnap(e.target.checked)}
                      />
                    </label>
                    <div className="zoom-row">
                      <IconButton
                        title="Verkleinern"
                        disabled={zoom <= 0.5}
                        onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
                      >
                        <Minus />
                      </IconButton>
                      <button
                        title="An Fenster anpassen"
                        onClick={() => setZoom(1)}
                      >
                        {Math.round(scale * 100)} %
                      </button>
                      <IconButton
                        title="Vergrößern"
                        disabled={zoom >= 1.8}
                        onClick={() => setZoom(Math.min(1.8, zoom + 0.1))}
                      >
                        <Plus />
                      </IconButton>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>
        )}
        <div className="workrow">
          <main className="workspace">
            <div
              className="canvas-region"
              onDragOver={(e) => {
                e.preventDefault();
              }}
              onDrop={(e) => {
                if (e.dataTransfer.files.length) {
                  e.preventDefault();
                  void importImages([...e.dataTransfer.files]);
                }
              }}
            >
              <div className="canvas-measure" ref={area}>
                <div
                  className="paper"
                  style={{
                    width: doc.width * scale,
                    height: doc.height * scale,
                  }}
                >
                  <div
                    className="scale-layer"
                    style={{ transform: `scale(${scale})` }}
                  >
                    <SlideSurface
                      doc={doc}
                      slide={s}
                      edit={edit}
                      clocks={clocks}
                      applications={{
                        generation,
                        max: maxApp,
                        tools: !liveMode || tools,
                      }}
                      operate={st.timer}
                    />
                  </div>
                </div>
              </div>
            </div>

            {!liveMode && notes && (
              <label className="notes">
                <StickyNote />
                Referentennotizen
                <textarea
                  key={s.id}
                  defaultValue={s.notes}
                  onBlur={(e) =>
                    st.editSlide((s) => (s.notes = e.target.value))
                  }
                />
              </label>
            )}
          </main>
          {showProps && (!liveMode || tools) && (
            <Inspector
              s={s}
              it={it}
              count={selected.length}
              backgroundImage={(file) => void importImages([file], true)}
              updateSlide={(p) => st.editSlide((s) => Object.assign(s, p))}
              patch={st.patch}
              tools={toolBar}
              hidden={st.stack.filter((i) => i.hidden)}
              reveal={(id) =>
                st.editElements((items) => {
                  const obj = items.find((i) => i.id === id);
                  if (obj) obj.hidden = false;
                })
              }
              close={() => {
                if (liveMode) reveal();
                else setProps(false);
              }}
              action={action}
              appControls={
                it?.kind === "app" && (
                  <div className="app-actions">
                    <label>
                      <input
                        type="checkbox"
                        checked={!!it.proportional}
                        onChange={(e) =>
                          st.patch({ proportional: e.target.checked })
                        }
                      />
                      Seitenverhältnis beibehalten
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!it.global}
                        onChange={(e) => st.patch({ global: e.target.checked })}
                      />
                      Auf allen Folien
                    </label>
                    <button
                      onClick={() => setMaxApp(maxApp === it.id ? "" : it.id)}
                    >
                      {maxApp === it.id
                        ? "Größe wiederherstellen"
                        : "Maximieren"}
                    </button>
                    <button
                      onClick={() =>
                        setGeneration((g) => ({
                          ...g,
                          [it.id]: (g[it.id] ?? 0) + 1,
                        }))
                      }
                    >
                      Neu starten · Freigaben widerrufen
                    </button>
                    <button onClick={() => action("delete")}>
                      Anwendung schließen
                    </button>
                  </div>
                )
              }
              format={format}
            />
          )}
        </div>
        {!liveMode && nav && (
          <Filmstrip
            doc={doc}
            index={index}
            go={go}
            add={() => st.newSlide()}
            move={(from, to) => {
              st.change((d) =>
                d.slides.splice(to, 0, d.slides.splice(from, 1)[0]),
              );
              go(to);
            }}
            close={() => setNav(false)}
            context={(x, y) => openContext("slide", x, y)}
          />
        )}
        {context && (
          <ContextMenu
            x={context.x}
            y={context.y}
            close={() => setContext(null)}
          >
            {context.type === "slide"
              ? slideMenu
              : it && (
                  <>
                    {context.hits.length > 1 && (
                      <details>
                        <summary>Element hier auswählen</summary>
                        {context.hits.map((id, n) => {
                          const obj = st.stack.find((i) => i.id === id);
                          if (!obj) return null;
                          const label =
                            obj.kind === "text"
                              ? obj.html?.replace(/<[^>]+>/g, " ").slice(0, 32)
                              : {
                                  shape: "Form",
                                  app: "Anwendung",
                                  timer: "Countdown",
                                  image: obj.pdfAsset ? "PDF-Seite" : "Bild",
                                }[obj.kind];
                          return (
                            <button
                              key={id}
                              onClick={() => {
                                st.select(id);
                                setContext(null);
                              }}
                            >
                              {n + 1} · {label}
                            </button>
                          );
                        })}
                      </details>
                    )}
                    <LayerButtons locked={it.locked} act={contextAction} />
                    <button onClick={() => contextAction("lock")}>
                      {it.locked ? "Entsperren" : "Fixieren"}
                    </button>
                    <button onClick={() => contextAction("duplicate")}>
                      Duplizieren
                    </button>
                    <button
                      disabled={it.locked}
                      onClick={() => contextAction("delete")}
                    >
                      Löschen
                    </button>
                  </>
                )}
          </ContextMenu>
        )}
        {liveMode && (
          <div className={"live-overlay " + (tools ? "expanded" : "")}>
            <div className="live-navigation">
              <IconButton
                title="Vorherige Folie"
                disabled={!index}
                onClick={() => go(index - 1)}
              >
                <ChevronLeft />
              </IconButton>
              <span>
                {index + 1} / {doc.slides.length}
              </span>
              <IconButton
                title="Nächste Folie"
                disabled={index === doc.slides.length - 1}
                onClick={() => go(index + 1)}
              >
                <ChevronRight />
              </IconButton>
              <i />
              <IconButton
                title={tools ? "Werkzeuge ausblenden" : "Werkzeuge einblenden"}
                active={tools}
                onClick={reveal}
              >
                {tools ? <PanelRightClose /> : <Plus />}
              </IconButton>
              {tools && (
                <>
                  <div className="popup-host">
                    <IconButton
                      title="Dateiausgabe"
                      onClick={() => pop("live-files")}
                    >
                      <MoreHorizontal />
                    </IconButton>
                    {menu === "live-files" && (
                      <div className="popup live-files">{fileActions}</div>
                    )}
                  </div>
                  <IconButton title="Neue Folie" onClick={() => st.newSlide()}>
                    <Plus />
                  </IconButton>
                  <IconButton
                    title="Rückgängig"
                    disabled={!st.history.current.past.length}
                    onClick={() => st.undo()}
                  >
                    <Undo2 />
                  </IconButton>
                  <IconButton
                    title="Referentenansicht öffnen"
                    onClick={refView}
                  >
                    <Monitor />
                  </IconButton>
                  <IconButton
                    title="Vollbild"
                    onClick={() => {
                      if (document.fullscreenElement)
                        void document.exitFullscreen();
                      else
                        void document.documentElement
                          .requestFullscreen()
                          .catch(report);
                    }}
                  >
                    <Maximize2 />
                  </IconButton>
                </>
              )}
              <IconButton
                title="Live-Präsentation beenden"
                onClick={() => setExit(true)}
              >
                <LogOut />
              </IconButton>
            </div>
          </div>
        )}
        <input
          ref={images}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          multiple
          onChange={(e) => {
            void importImages([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <input
          ref={pdfFile}
          hidden
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importPDF(f);
            e.target.value = "";
          }}
        />
        {library && !liveMode && (
          <Library
            applications={() => setApplications("manage")}
            external={external}
            flush={st.flush}
            w={w}
            update={st.update}
            close={() => setLibrary(false)}
            open={async (id) => {
              if (await st.open(id)) setLibrary(false);
            }}
            ask={ask}
            pdf={exportPDF}
            error={report}
          />
        )}
        {applications && (
          <Applications
            live={liveMode}
            close={() => setApplications(null)}
            ask={ask}
            insert={
              applications === "insert"
                ? (card, scope) => {
                    const obj = item("app", {
                      app: {
                        id: card.id,
                        rev: card.rev,
                        entry: card.entry,
                        name: card.name,
                        preview: card.preview,
                      },
                      global: scope !== "slide",
                      temporary: scope === "temporary",
                      w: doc.width * 0.6,
                      h: doc.height * 0.65,
                    });
                    st.editSlide((s) => s.items.push(placeItem(obj, s, doc)));
                    st.selectIds([obj.id]);
                    setApplications(null);
                  }
                : undefined
            }
          />
        )}
        {exit && (
          <Modal title="Live-Präsentation beenden" close={() => setExit(false)}>
            {pilotMode() ? (
              <button onClick={() => void finish("discard")}>
                Präsentation von vorne starten
              </button>
            ) : (
              <>
                <p>
                  Wie möchtest du die Änderungen dieser Unterrichtsstunde
                  speichern?
                </p>
                <div className="exit-options">
                  <button className="primary" onClick={() => finish("apply")}>
                    <Check />
                    Änderungen übernehmen
                  </button>
                  <button onClick={() => finish("copy")}>
                    <Copy />
                    Als Unterrichtsfassung speichern
                  </button>
                  <button onClick={() => finish("discard")}>
                    <Trash2 />
                    Änderungen verwerfen
                  </button>
                </div>
              </>
            )}
          </Modal>
        )}
        {keys && (
          <Modal title="Tastenkürzel" close={() => setKeys(false)}>
            <dl className="shortcuts">
              {[
                ["Live präsentieren", "F5"],
                ["Live-Werkzeuge", "T"],
                ["Folie wechseln", "← / →"],
                ["Element verschieben", "Pfeiltasten"],
                ["Mehrfachauswahl", "Umschalt + Klick"],
                ["Text bearbeiten", "Enter / Doppelklick"],
                ["Kopieren / Einfügen", "⌘ / Strg + C / V"],
                ["Rückgängig", "⌘ / Strg + Z"],
                ["Live-Präsentation beenden", "Esc"],
              ].map(([a, b]) => (
                <React.Fragment key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </React.Fragment>
              ))}
            </dl>
          </Modal>
        )}
        {request && (
          <FormDialog
            request={request}
            finish={(v) => {
              request.done(v);
              setRequest(null);
            }}
          />
        )}
        {busy && (
          <Modal title={busy} close={() => {}}>
            <progress />
          </Modal>
        )}
        {st.notice && (
          <Modal title="Hinweis" close={() => st.setNotice("")}>
            <p role="alert">{st.notice}</p>
            <footer>
              <button onClick={() => st.setNotice("")}>Schließen</button>
            </footer>
          </Modal>
        )}
        {presenter && liveMode && (
          <Presenter
            win={presenter}
            doc={doc}
            index={index}
            clocks={clocks}
            go={go}
            closed={() => setPresenter(null)}
          />
        )}
      </div>
      {print && (
        <div className="print-root" ref={printRoot}>
          <style>
            {"@page {size:" +
              print.doc.width +
              "px " +
              print.doc.height +
              "px; margin:0}"}
          </style>
          {print.pages.map((n) => (
            <div key={n} className="print-page">
              <SlideSurface doc={print.doc} slide={print.doc.slides[n]} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
