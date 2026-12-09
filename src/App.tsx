import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  ChevronRight,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Plus,
  Minus,
  Play,
  FolderOpen,
  Check,
  Undo2,
  Redo2,
  MoreHorizontal,
  MousePointer2,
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
  Scan,
  Monitor,
  PanelsTopLeft,
  Keyboard,
  SlidersHorizontal,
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
import { SlideSurface, FittedSlide } from "./SlideView";
import { useStudio } from "./useStudio";
import { Inspector, shapeNames } from "./Inspector";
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
declare global {
  interface Window {
    folioDesktop?: { savePDF: (name: string) => Promise<boolean> };
  }
}
const pad = (n: number) => String(n).padStart(2, "0");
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
  const [library, setLibrary] = useState(false),
    [tools, setTools] = useState(false),
    [nav, setNav] = useState(true),
    [props, setProps] = useState(true),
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
    printRoot = useRef<HTMLDivElement>(null),
    dragging = useRef(-1);
  const liveMode = !!live;
  const [tablet, setTablet] = useState(window.innerWidth < 1040);
  useEffect(() => {
    const m = matchMedia("(max-width: 1039px)");
    const cb = () => setTablet(m.matches);
    m.addEventListener("change", cb);
    return () => m.removeEventListener("change", cb);
  }, []);
  const [smallProps, setSmallProps] = useState(false),
    showProps = liveMode ? tools && smallProps : tablet ? smallProps : props;
  const extra = liveMode
    ? doc.slides
        .filter((a) => a.id !== s.id)
        .flatMap((a) => a.items.filter((i) => i.kind === "timer" && i.global))
    : [];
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
    setSmallProps(false);
  }
  function present() {
    setLibrary(false);
    setMenu("");
    setTools(false);
    setSmallProps(false);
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
    st.finish(result, name);
    setPresenter(null);
    setExit(false);
    setTools(false);
    setMenu("");
    setSmallProps(false);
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
  async function importImages(files: File[]) {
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
        const src = await dataUrl(file),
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
        d.slides[index].items.push(...items);
      });
      st.selectIds(items.map((i) => i.id));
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
      setPrint({ doc: d, pages });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      if (!printRoot.current)
        throw Error("Druckansicht konnte nicht aufgebaut werden.");
      await printReady(printRoot.current);
      if (window.folioDesktop) await window.folioDesktop.savePDF(d.name);
      else window.print();
    } catch (e) {
      report(e);
    } finally {
      setPrint(null);
    }
  }
  async function slideAction(a: string) {
    setMenu("");
    if (a === "copy") st.newSlide(true);
    if (
      a === "delete" &&
      doc.slides.length > 1 &&
      (await ask("Folie löschen?", "Löschen", [], s.name))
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
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      ) {
        if (e.key === "Escape") target.blur();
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
          st.selectIds(s.items.filter((i) => !i.hidden).map((i) => i.id));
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
      st.editSlide((s) => {
        const i = s.items.find((i) => i.id === id);
        if (i && !i.locked) Object.assign(i, { w, h });
      }),
    text: st.editText,
    editing,
    setEditing: st.setEditing,
    snap,
  };
  const scale = fitScale * (liveMode ? 1 : zoom);
  const slideMenu = (
    <div className="popup">
      <button onClick={() => slideAction("copy")}>
        <Copy />
        Folie duplizieren
      </button>
      <button disabled={!index} onClick={() => slideAction("up")}>
        <ArrowUp />
        Nach oben
      </button>
      <button
        disabled={index === doc.slides.length - 1}
        onClick={() => slideAction("down")}
      >
        <ArrowDown />
        Nach unten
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
    <div className="tool-dock" role="toolbar" aria-label="Folienwerkzeuge">
      <button
        title="Auswählen"
        className="tool active"
        onClick={() => {
          st.clear();
          setMenu("");
        }}
      >
        <MousePointer2 />
        <span>Auswahl</span>
      </button>
      <i />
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
          <div className="popup above">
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
      <i />
      <div className="popup-host">
        <button
          className="tool"
          title="Weitere Werkzeuge"
          onClick={() => pop("more")}
        >
          <MoreHorizontal />
          <span>Mehr</span>
        </button>
        {menu === "more" && (
          <div className="popup above">
            <button
              onClick={() => {
                setMenu("");
                pdfFile.current?.click();
              }}
            >
              <FileText />
              PDF importieren
            </button>
            <button
              onClick={() => {
                st.newSlide();
                setMenu("");
              }}
            >
              <Plus />
              Neue Folie
            </button>
            <button onClick={() => exportPDF(doc)}>
              <FileDown />
              PDF exportieren
            </button>
            <button
              onClick={() => {
                setMenu("");
                exportProject(doc);
              }}
            >
              <Download />
              Projekt exportieren
            </button>
            {liveMode && (
              <button onClick={refView}>
                <Monitor />
                Referentenansicht
              </button>
            )}
          </div>
        )}
      </div>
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
            <ChevronRight className="crumb-sep" />
            <span className="crumb-doc">{doc.name}</span>
            <div className="header-end">
              <button
                className={
                  "save-status " + (st.saved.includes("fehl") ? "error" : "")
                }
                title={st.saved}
                onClick={() => void st.flush()}
              >
                <span />
                {st.saved}
              </button>
              <i className="divider" />
              <button className="primary present-btn" onClick={present}>
                <Play fill="currentColor" />
                Live präsentieren
              </button>
            </div>
          </header>
        )}
        <div className="workrow">
          {!liveMode && nav && (
            <aside className="rail">
              <div className="panel-title">
                <span>
                  Folien <em>{doc.slides.length}</em>
                </span>
                <IconButton
                  title="Foliennavigation ausblenden"
                  onClick={() => setNav(false)}
                >
                  <PanelLeftClose />
                </IconButton>
              </div>
              <div className="thumbs">
                {doc.slides.map((v, n) => (
                  <button
                    key={v.id}
                    draggable
                    onDragStart={() => (dragging.current = n)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = dragging.current;
                      if (from >= 0 && from !== n) {
                        st.change((d) => {
                          d.slides.splice(n, 0, d.slides.splice(from, 1)[0]);
                        });
                        go(n);
                      }
                      dragging.current = -1;
                    }}
                    onDragEnd={() => (dragging.current = -1)}
                    className={"thumb" + (index === n ? " current" : "")}
                    aria-current={index === n ? "page" : undefined}
                    aria-label={"Folie " + (n + 1) + " · " + v.name}
                    onClick={() => go(n)}
                  >
                    <div
                      className="thumb-picture"
                      style={{ aspectRatio: doc.width / doc.height }}
                    >
                      <FittedSlide doc={doc} slide={v} />
                    </div>
                    <div className="thumb-label">
                      <b>{pad(n + 1)}</b>
                      <span>{v.name}</span>
                      {index === n && <i />}
                    </div>
                  </button>
                ))}
              </div>
              <div className="rail-foot">
                <button onClick={() => st.newSlide()}>
                  <Plus />
                  Neue Folie
                </button>
              </div>
            </aside>
          )}
          <main className="workspace">
            {!liveMode && (
              <div className="work-head">
                <div className="work-title">
                  {!nav && (
                    <IconButton
                      title="Foliennavigation einblenden"
                      onClick={() => setNav(true)}
                    >
                      <PanelLeftOpen />
                    </IconButton>
                  )}
                  <span className="document-icon">
                    <PanelsTopLeft />
                  </span>
                  <div>
                    <h1>{doc.name}</h1>
                    <p>
                      Folie {pad(index + 1)}
                      <i /> {s.name}
                    </p>
                  </div>
                </div>
                <div className="actions">
                  <IconButton
                    title="Rückgängig"
                    disabled={!st.history.current.past.length}
                    onClick={() => st.undo()}
                  >
                    <Undo2 />
                  </IconButton>
                  <IconButton
                    title="Wiederholen"
                    disabled={!st.history.current.future.length}
                    onClick={() => st.undo(true)}
                  >
                    <Redo2 />
                  </IconButton>
                  <i className="divider" />
                  <div className="popup-host">
                    <IconButton
                      title="Folienaktionen"
                      onClick={() => pop("slide")}
                    >
                      <MoreHorizontal />
                    </IconButton>
                    {menu === "slide" && slideMenu}
                  </div>
                  {!showProps && (
                    <IconButton
                      title="Eigenschaften einblenden"
                      onClick={() => {
                        setProps(true);
                        setSmallProps(true);
                      }}
                    >
                      <PanelRightOpen />
                    </IconButton>
                  )}
                </div>
              </div>
            )}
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
                      operate={st.timer}
                      extra={extra}
                    />
                  </div>
                </div>
              </div>
            </div>
            {!liveMode && <div className="dock-slot">{toolBar}</div>}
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
              index={index}
              count={selected.length}
              ratio={
                doc.width / doc.height === 16 / 9
                  ? "Breitbild (16:9)"
                  : doc.width + " × " + doc.height
              }
              updateSlide={(p) => st.editSlide((s) => Object.assign(s, p))}
              patch={st.patch}
              close={() => {
                setProps(false);
                setSmallProps(false);
              }}
              action={action}
              select={st.select}
              layer={(id, key) =>
                st.editSlide((s) => {
                  const i = s.items.find((i) => i.id === id)!;
                  if (key === "locked" || !i.locked) i[key] = !i[key];
                })
              }
              snap={snap}
              setSnap={setSnap}
              format={format}
            />
          )}
        </div>
        {!liveMode && (
          <footer className="statusbar">
            <span className="editor-status">
              <i />
              Editor
            </span>
            <i className="divider" />
            <span>
              Folie {index + 1} von {doc.slides.length}
            </span>
            <button
              className={notes ? "chosen" : ""}
              onClick={() => setNotes(!notes)}
            >
              <StickyNote />
              Notizen
            </button>
            <div className="footer-end">
              <IconButton
                title="Verkleinern"
                disabled={zoom <= 0.5}
                onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
              >
                <Minus />
              </IconButton>
              <button title="Zoom zurücksetzen" onClick={() => setZoom(1)}>
                {Math.round(scale * 100)} %
              </button>
              <IconButton
                title="Vergrößern"
                disabled={zoom >= 1.8}
                onClick={() => setZoom(Math.min(1.8, zoom + 0.1))}
              >
                <Plus />
              </IconButton>
              <i className="divider" />
              <IconButton
                title="An Fenster anpassen"
                onClick={() => setZoom(1)}
              >
                <Scan />
              </IconButton>
              <IconButton title="Tastenkürzel" onClick={() => setKeys(true)}>
                <Keyboard />
              </IconButton>
            </div>
          </footer>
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
                <SlidersHorizontal />
              </IconButton>
              {tools && (
                <>
                  <IconButton
                    title="Eigenschaften"
                    onClick={() => setSmallProps(!smallProps)}
                  >
                    <PanelRightOpen />
                  </IconButton>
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
            {tools && toolBar}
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
            w={w}
            update={st.update}
            close={() => setLibrary(false)}
            open={(id) => {
              st.open(id);
              setLibrary(false);
            }}
            ask={ask}
            pdf={exportPDF}
            error={report}
          />
        )}
        {exit && (
          <Modal title="Live-Präsentation beenden" close={() => setExit(false)}>
            <p>
              Wie möchtest du die Änderungen dieser Unterrichtsstunde speichern?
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
              <SlideSurface
                doc={print.doc}
                slide={print.doc.slides[n]}
                extra={print.doc.slides
                  .filter((_, idx) => idx !== n)
                  .flatMap((s) =>
                    s.items.filter((i) => i.kind === "timer" && i.global),
                  )}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
