import { Results } from "./ResultComparison";
import {visibleResult,methodTemplate,templateItems,applyMethod,resultDocument} from "./results";
import {partKeys} from "./cover";
import {BookmarkPlus} from "lucide-react";
import { seriesLabels } from "./chart";
import {BoardKeyboard} from "./BoardKeyboard";
import {SlidersHorizontal} from "lucide-react";
import { PersonalColors } from "./personal-colors";
import { concealed, shownAt, hiddenDataSources, inheritedProtection } from "./cover";
import {
  PictureShelf,
  Palette,
  pictureDrop,
  pictureSource,
  useCollection,
  type Picture,
} from "./Collection";
import { bounded, liveMark } from "./live-phase";
import { ChartPicker, MapColumns, ChartPanel } from "./ChartTools";
import { inRange } from "./table-edit";
import {
  bind,
  suggest,
  identifierHeading,
  numericX,
  emptyChart,
  type Mapping,
  type Chart,
  type ChartType,
} from "./chart";
import { ChartLine, BriefcaseBusiness } from "lucide-react";
import { Floating } from "./Floating";
import { readabilityIssues } from "./readability";
import { projectionHints } from "./projection-hints";
import {QualityReview} from "./QualityReview";
import type {QualityFinding,QualityReview as Review} from "./quality-findings";
import {stackItems} from "./layers";
import { sealExportImages, visibleImageData, needsSealedImage } from "./export-images";
import {methods, type Method} from "./methods";
import {applyValueAction,type ValueAction} from "./value-square";
import { validRange } from "./table-edit";
import { Templates, templateFields } from "./Templates";
import { applyDesign, styleItem } from "./design";
import { makeTemplate } from "./slide-transfer";
import { makeTable } from "./table";
import type { CellSelection, TableControls } from "./TableElement";
import { Camera } from "lucide-react";
import { Applications } from "./Applications";
import { webTrial } from "./web-file";
import { pilotMode } from "./scorm";
import { flushSync } from "react-dom";
import {
  captureSlides,
  insertSlides,
  moveSlides,
  removeSlides,
  selectionProject,
  captureFormat,
  applyFormat,
} from "./slide-transfer";
import { slidePoint, bounds } from "./geometry";
import { coordinateBoard, timeBoard, extendRelation, canStartRelation, connectRelation } from "./board-generators";
import {LiveTimerSettings} from "./LiveTimerSettings";
import {PhasePlanDialog} from "./PhasePlanDialog";
import {defaultPhasePlan,supportsPreparedPhases,legacyPhaseWidget,validPhasePlan,type PhasePlan} from "./phase-plan";
import {LiveMeasurements} from "./LiveMeasurements";
import {appendMeasurement,type Measurement} from "./live-measurements";
import {widgetScope,widgetScopes} from "./widget-scope";
import {adopt,attach,detach,statement,livingDock,type LivingAction,type Binding} from "./living";
import {isLine, connector} from "./connectors";
import { ActionRing, type Shortcut } from "./ActionRing";
import { BoardPalette } from "./BoardPalette";
import { navigateStep, presentationKey, steps, type BoardTool } from "./board";
import { Pencil, MonitorOff } from "lucide-react";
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
  Table2,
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
  FilePlus2,
  Move,
  ZoomIn,
  Minimize2,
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
import { exportProject, cleanHTML, checkLesson, dataUrl } from "./storage";
import { SlideSurface } from "./SlideView";
import { LiveSlidePicker } from "./LiveSlidePicker";
import { useStudio } from "./useStudio";
import { Inspector, shapeNames } from "./Inspector";
import { useFinderOpen } from "./useFinderOpen";
import { startupIssues, finderLibrary } from "./storage";
import { Library, type LibraryLocation } from "./Library";
import {
  Modal,
  IconButton,
  Brand,
  FormDialog,
  type Field,
  type Ask,
} from "./ui";
import { Presenter } from "./Presenter";
import {
  mediaAccept,
  imageAccept,
  imageType,
  imageResource,
  pdfResources,
  readDrop,
  type DropFile,
} from "./file-import";
import { printReady, openPDF } from "./pdf";
import { readPDFBundle } from "./pdf-bundle";
import { worksheetImageResources, worksheetPDFResources } from "./worksheet-import";
import { wordResources } from "./word-import";
import { importPowerPoint } from "./pptx-import";
import { MaterialWorkbench, ImageCompare } from "./MaterialWorkbench";
import { ClipMaterial } from "./ClipMaterial";
import { renderCrop } from "./camera/capture";
import { adoptMaterial, type MaterialPage } from "./material-layout";
import { escapeMaterialText } from "./mystery-import";
import { growText } from "./text-layout";
import {methodPages,printLayers} from "./method-print";
import {prepareCardFonts} from "./workshop";
import { studentPDF, imposeHandout } from "./pdf-editions";
import { StatisticsDialog } from "./StatisticsDialog";
import { bindStatistics, preferredStatisticsColumns, statisticsColumn } from "./statistics";
import type { TableData } from "./table";
// A browser may omit the synthesized click after a drag on the board.
// Trigger one download inside the trusted touch release. Mouse and keyboard
// activation continue to use the normal button click.
function TrialSave({ save }: { save: () => void }) {
  const touch = useRef<number | null>(null);
  return (
    <button
      className="trial-save"
      title="Nur in dieser Sitzung · Als Folio-Datei exportieren"
      onPointerDown={(e) => {
        if (e.isPrimary)
          touch.current = e.pointerType === "touch" ? e.pointerId : null;
      }}
      onPointerCancel={() => { touch.current = null; }}
      onPointerUp={(e) => {
        if (touch.current !== e.pointerId) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX < r.right &&
            e.clientY >= r.top && e.clientY < r.bottom) save();
      }}
      onClick={(e) => {
        if (touch.current === null || e.detail === 0) save();
        touch.current = null;
      }}
    >
      Datei sichern
    </button>
  );
}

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
    go: navigate,
    action,
    report,
  } = st;
  const [boardTool, setBoardTool] = useState<BoardTool>("select"),
    [palette, setPalette] = useState(false),
    [blackout, setBlackout] = useState(false);
  const [inkColors, setInkColors] = useState({
      pen: "#245bb0",
      marker: "#f1be26",
    }),
    [inkWeights, setInkWeights] = useState({ pen: 2, marker: 2 });
  const inkKind = boardTool === "marker" ? "marker" : "pen",
    inkColor = inkColors[inkKind],
    weight = inkWeights[inkKind];
  const step = live?.step ?? 0,
    order = live ? steps(doc, s) : [];
  const activeView=useRef({docId:doc.id,slideId:s.id,step,live:!!live,uncovered:st.uncovered,stack:st.stack});
  activeView.current={docId:doc.id,slideId:s.id,step,live:!!live,uncovered:st.uncovered,stack:st.stack};
  function advance(direction: number) {
    if (blackout) {
      setBlackout(false);
      return;
    }
    if (!live) {
      go(index + direction);
      return;
    }
    const next = navigateStep(doc, index, step, direction);
    if (next.index !== index || next.step !== step)
      navigate(next.index, next.step);
  }
  function toggleBoard() {
    setPanning(false);
    st.clear();
    setMenu("");
    if (palette) {
      setBoardTool("select");
      setPalette(false);
    } else {
      setPalette(true);
      setBoardTool("pen");
      if (live) setTools(false);
    }
  }

  const labelSeed = useRef(false);
  const [picked, setPicked] = useState<string[]>([]),
    anchor = useRef(""),
    slideClip = useRef<Doc | null>(null);
  const clipKind = useRef<"slides" | "items" | null>(null),
    clipToken = useRef(""),
    menuCopy = useRef(false);
  const [brush, setBrush] = useState<ReturnType<typeof captureFormat> | null>(
    null,
  );
  const validPicked = doc.slides
    .filter((sl) => picked.includes(sl.id))
    .map((sl) => sl.id);
  const normalChosen = validPicked.includes(s.id) ? validPicked : [s.id];
  function go(n: number) {
    setPicked([]);
    anchor.current = "";
    navigate(n);
  }
  function choose(n: number, toggle = false, range = false) {
    const id = doc.slides[n].id;
    let ids = [id];
    if (range) {
      const a = doc.slides.findIndex(
        (sl) => sl.id === (anchor.current || s.id),
      );
      ids = doc.slides
        .slice(Math.min(a < 0 ? n : a, n), Math.max(a, n) + 1)
        .map((sl) => sl.id);
      if (toggle) ids = [...new Set([...chosen, ...ids])];
    } else {
      anchor.current = id;
      if (toggle)
        ids =
          chosen.includes(id) && chosen.length > 1
            ? chosen.filter((x) => x !== id)
            : [...new Set([...chosen, id])];
    }
    setPicked(ids);
    navigate(
      ids.includes(id) ? n : doc.slides.findIndex((sl) => sl.id === ids.at(-1)),
    );
  }
  function relocate(ids: string[], at: number) {
    st.change((d) => moveSlides(d, ids, at));
    setPicked(ids);
    navigate(at);
  }
  function pasteSlides(snapshot: Doc, at: number) {
    let ids: string[] = [];
    st.change((d) => {
      ids = insertSlides(d, snapshot, at);
    });
    setPicked(ids);
    navigate(at);
  }
  const [applications, setApplications] = useState<"insert" | "manage" | null>(
      null,
    ),
    [generation, setGeneration] = useState<Record<string, number>>({}),
    [maxApp, setMaxApp] = useState("");
  const [templates, setTemplates] = useState<boolean|"methods">(false);
  const [results,compareResults]=useState(false),[savedResult,showSaved]=useState("");
  useEffect(()=>{
    if(!savedResult)return;
    const timer=setTimeout(()=>showSaved(""),2700);
    return ()=>clearTimeout(timer);
  },[savedResult]);
  useEffect(()=>{compareResults(false);showSaved("");},[s.id,doc.id,!!live]);
  const [library, setLibrary] = useState(false),
    [tools, setTools] = useState(false),
    [nav, setNav] = useState(true),
    [props, setProps] = useState<boolean | null>(null),
    [snap, setSnap] = useState(true),
    [notes, setNotes] = useState(false),
    [menu, setMenu] = useState(""),
    [exit, setExit] = useState(false),
    [exitDetails,setExitDetails]=useState(""),
    [directPresentation,setDirectPresentation]=useState<string|null>(null),
    [keys, setKeys] = useState(false),
    [zoom, setZoom] = useState(1),
    [presenter, setPresenter] = useState<Window | null>(null),
    [busy, setBusy] = useState(""),
    [print, setPrint] = useState<{ doc: Doc; pages: number[] } | null>(null);
  const [liveZoom,setLiveZoom]=useState(1),[panning,setPanning]=useState(false),[viewRevision,setViewRevision]=useState(0);
  const canvasRegion=useRef<HTMLDivElement>(null);
  const viewCenter=useRef<{x:number;y:number}|null>(null);
  const panDrag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
  useLayoutEffect(()=>{
    setLiveZoom(1);setPanning(false);viewCenter.current=null;panDrag.current=null;
    const region=canvasRegion.current;if(region){region.scrollLeft=0;region.scrollTop=0;}
  },[doc.id,s.id,!!live,st.session.current]);
  useLayoutEffect(()=>{
    const region=canvasRegion.current,target=viewCenter.current;
    const paper=region?.querySelector(".paper");
    if(!region||!paper||!target)return;
    const r=region.getBoundingClientRect(),p=paper.getBoundingClientRect();
    region.scrollLeft+=p.left+p.width*target.x-(r.left+r.width/2);
    region.scrollTop+=p.top+p.height*target.y-(r.top+r.height/2);
    viewCenter.current=null;
  },[liveZoom,viewRevision]);
  function zoomLive(next:number,center?:{x:number;y:number}){
    const region=canvasRegion.current,paper=region?.querySelector(".paper");
    if(!region||!paper)return;
    const r=region.getBoundingClientRect(),p=paper.getBoundingClientRect();
    viewCenter.current=center??{x:Math.max(0,Math.min(1,(r.left+r.width/2-p.left)/p.width)),y:Math.max(0,Math.min(1,(r.top+r.height/2-p.top)/p.height))};
    const value=Math.min(4,Math.max(1,next));if(value===1){setPanning(false);panDrag.current=null;viewCenter.current={x:.5,y:.5};}
    setLiveZoom(value);setViewRevision(n=>n+1);
  }
  function focusSelection(){
    const suppressed=hiddenDataSources(doc,s,new Set(st.uncovered),step);
    const visible=st.stack.filter(i=>selected.includes(i.id)&&!concealed(i,new Set(st.uncovered))&&shownAt(i,step)&&!suppressed.has(i.id));
    if(!visible.length)return;
    const b=bounds(visible),k=Math.max(1,Math.min(4,doc.width/(Math.max(1,b.w)*1.15),doc.height/(Math.max(1,b.h)*1.15)));
    zoomLive(k,{x:Math.max(0,Math.min(1,(b.x+b.w/2)/doc.width)),y:Math.max(0,Math.min(1,(b.y+b.h/2)/doc.height))});setMenu("");
  }
  function togglePan(){
    if(liveZoom<=1)return;
    setPanning(v=>!v);setPalette(false);setBoardTool("select");setMenu("");st.clear();panDrag.current=null;
  }
  const [statsSource,setStatsSource]=useState<{id:string;table:TableData}|null>(null);
  const [resultFiles,setResultFiles]=useState<File[]|null>(null);
  const [clipSource,setClipSource]=useState<string|null>(null);
  const [compareSources,setCompareSources]=useState<[string,string]|null>(null);
  useEffect(()=>{setResultFiles(null);setClipSource(null);setCompareSources(null);setStatsSource(null);},[doc.id,s.id,!!live,st.session.current]);
  function openResults(files:File[]=[]){
    setPanning(false);panDrag.current=null;
    setContext(null);setMenu("");st.clear();setResultFiles(files);
  }
  function applyMaterial(pages:MaterialPage[]){
    try{
      let ids:string[]=[];
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);
        if(!target||d.id!==doc.id)throw Error("Zielfolie nicht mehr verfügbar.");
        const output=adoptMaterial(pages,d);
        Object.assign(d.media,output.media);target.items.push(...output.items);ids=output.items.map(obj=>obj.id);
      });
      setResultFiles(null);st.selectIds(ids);
    }catch(e){report(e);}
  }
  function applyClip(data:string,width:number,height:number){
    const asset=uid(),k=Math.min(doc.width*.8/width,doc.height*.8/height,1);
    const obj=item("image",{asset,w:width*k,h:height*k,x:(doc.width-width*k)/2,y:(doc.height-height*k)/2});
    try{
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);
        if(!target||d.id!==doc.id)throw Error("Zielfolie nicht mehr verfügbar.");
        d.media[asset]=data;target.items.push(obj);
      });
      setClipSource(null);setResultFiles(null);st.selectIds([obj.id]);
    }catch(e){report(e);}
  }
  function openStatistics(source:Item){
    if(source.kind!=="table"||!source.table||source.statisticsSource||source.hidden||
      (live&&(concealed(source,new Set(st.uncovered))||!shownAt(source,step))))return;
    setContext(null);
    setStatsSource({id:source.id,table:structuredClone(source.table)});
  }
  function applyStatistics(rows:string[][],options:{linked:boolean;header:boolean;cols:number[]}){
    try{
      const data=makeTable(rows.length,rows[0].length);
      // The count fits in two digits. Give the longer headings room to
      // wrap without clipping, keeping the values at their regular size.
      data.cols=[1.15,.36,1.05,1.05,1.05,1.19,1.15];
      data.rows[0]=1.72;
      rows.forEach((row,r)=>row.forEach((text,c)=>{
        data.cells[r][c]={text,...(statisticsColumn(r,c)?{numberFormat:"statistics" as const}:{}),...(r===0?{bold:true,fill:"#e5ede6"}:{})};
      }));
      const obj=item("table",{table:data,w:doc.width*.94,h:Math.min(doc.height*.82,Math.max(125,rows.length*44+32)),x:doc.width*.03,y:doc.height*.08,size:Math.max(10,Math.min(23,doc.width/56))});
      if(obj.w>doc.width||obj.h>doc.height)throw Error("Die Ergebnistabelle ist zu groß. Bitte weniger Messreihen auswählen.");
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);
        if(!target||d.id!==doc.id)throw Error("Zielfolie nicht mehr verfügbar.");
        const source=statsSource&&stackItems(d,target).find(it=>it.id===statsSource.id);
        if(!source?.table||source.hidden||source.statisticsSource||
          (live&&(concealed(source,new Set(st.uncovered))||!shownAt(source,step)))||
          JSON.stringify(source.table)!==JSON.stringify(statsSource!.table))
          throw Error("Rohdaten wurden geändert. Bitte Auswertung erneut öffnen.");
        if(options.linked)obj.statisticsSource=bindStatistics(source,options.header,options.cols);
        // Even an explicitly requested snapshot retains the initial visibility.
        if(source.cover)obj.cover=true;
        if(source.reveal!==undefined)obj.reveal=source.reveal;
        target.items.push(placeItem(obj,target,d));
      });
      setStatsSource(null);st.selectIds([obj.id]);
    }catch(e){report(e);}
  }
  function applyOCR(text:string){
    try{
      if(!text.trim()||text.length>12000)throw Error("Text ist leer oder zu lang.");
      const obj=item("text",{html:escapeMaterialText(text),x:doc.width*.1,y:doc.height*.08,w:doc.width*.8,h:doc.height*.25,size:28,align:"left"});
      growText(obj);
      const k=Math.min(1,doc.height*.84/obj.h,doc.width*.8/obj.w);
      if(k<1){obj.w*=k;obj.h*=k;obj.size=Math.max(1,obj.size!*k);}
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);
        if(!target||d.id!==doc.id)throw Error("Zielfolie nicht mehr verfügbar.");
        target.items.push(obj);
      });
      setClipSource(null);setResultFiles(null);st.selectIds([obj.id]);
    }catch(e){report(e);}
  }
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
  useEffect(() => {
    // During a file drag the canvas must receive the drop, even above an embedded lesson.
    const clear = () =>
      document.documentElement.classList.remove("folio-file-drag");
    const enter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files"))
        document.documentElement.classList.add("folio-file-drag");
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) clear();
    };
    window.addEventListener("dragenter", enter, true);
    window.addEventListener("dragleave", leave, true);
    window.addEventListener("drop", clear, true);
    window.addEventListener("dragend", clear, true);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("dragenter", enter, true);
      window.removeEventListener("dragleave", leave, true);
      window.removeEventListener("drop", clear, true);
      window.removeEventListener("dragend", clear, true);
      window.removeEventListener("blur", clear);
    };
  }, []);
  const focusSlide = useRef(false);
  useLayoutEffect(() => {
    if (!library && focusSlide.current) {
      focusSlide.current = false;
      area.current
        ?.querySelector<HTMLElement>(".paper")
        ?.focus({ preventScroll: true });
    }
  }, [library]);
  const liveMode = !!live;
  const [largeBoard,setLargeBoard]=useState(()=>window.matchMedia("(any-pointer:coarse)").matches);
  const [slidePicker,setSlidePicker]=useState(false);
  useEffect(()=>{
    document.body.classList.toggle("folio-board-large",liveMode&&largeBoard);
    return ()=>{document.body.classList.remove("folio-board-large");};
  },[liveMode,largeBoard]);
  useEffect(()=>{if(!liveMode)setSlidePicker(false);},[liveMode]);
  const liveObjects = liveMode && !blackout && !maxApp && !panning && boardTool === "select";
  const [activeValues,setActiveValues]=useState<{board:string;group:number}|undefined>();
  useEffect(()=>setActiveValues(undefined),[doc.id,s.id,liveMode,step]);
  function updateValues(id:string,command:ValueAction){
    try{st.change(d=>{
      const current=activeView.current,slide=d.slides.find(sl=>sl.id===current.slideId),obj=slide&&stackItems(d,slide).find(o=>o.id===id);
      if(!obj||!slide||obj.locked||obj.hidden||(current.live&&(concealed(obj,new Set(current.uncovered))||!shownAt(obj,current.step))))throw Error("Wertequadrat nicht verfügbar.");
      applyValueAction(d,id,command);
    });}catch(e){report(e);}
  }
  async function saveRescue(){
    try{
      const path=await window.folioDesktop?.emergency();
      if(!path)return;
      st.setNotice("");
      if(await ask("Separate Kopie gespeichert","Dateien neu laden",[],
        "Deine Arbeit liegt im gewählten Ordner. Neu laden übernimmt den Bibliotheksstand von der Festplatte und verwirft noch offene Änderungen im Fenster. Die Kopie kannst du danach importieren."))
        st.reloadAfterCopy();
    }catch(e){report(e)}
  }
  const [unavailable, setUnavailable] = useState(false);
  const finderNote = useFinderOpen(st, () => {
    setLibrary(false);
    setTemplates(false);
  }, () => setTemplates(true));
  const [external, setExternal] = useState(false);
  useEffect(() => {
    if (startupIssues.length) report(startupIssues.splice(0).join("\n"));
    const api = window.folioDesktop;
    if (!api?.changed) return;
    let active = true;
    async function check() {
      try {
        const changed = await api!.changed();
        if(active){setUnavailable(false);setExternal(changed)}
      } catch (e) {
        if(active){setExternal(true);setUnavailable(finderLibrary);if(!finderLibrary)report(e)}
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
  const showProps = !liveMode && (props ?? !tablet);
  const [context, setContext] = useState<{
    type: "item" | "slide";
    slideId?: string;
    quick?: boolean;
    hits: string[];
    x: number;
    y: number;
  } | null>(null);
  const chosen =
    context?.type === "slide" &&
    context.slideId &&
    !normalChosen.includes(context.slideId)
      ? [context.slideId]
      : normalChosen;
  function openContext(
    type: "item" | "slide",
    x: number,
    y: number,
    slideId?: string,
    quickId?: string,
  ) {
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
    setContext({
      type, x, y, slideId,
      hits: quickId ? [...new Set([quickId, ...hits])] : hits,
      quick: !!quickId,
    });
  }
  const ringSelection=st.stack.filter(obj=>selected.includes(obj.id));
  const ringAllowed=context?.quick && it && selected.includes(context.hits[0]) &&
    ringSelection.every(obj=>!obj.locked && !obj.hidden && (!liveMode ||
      (shownAt(obj,step)&&!concealed(obj,new Set(st.uncovered))&&
        !hiddenDataSources(doc,s,new Set(st.uncovered),step).has(obj.id))));
  useLayoutEffect(()=>{
    if(context?.quick && (!selected.includes(context.hits[0]) || blackout || maxApp || boardTool!=="select"))
      setContext(null);
  },[context,selected,blackout,maxApp,boardTool]);
  useLayoutEffect(()=>setContext(null),[doc.id,s.id,step,liveMode]);
  function closeObjectContext() {
    setContext(null);
    area.current
      ?.querySelector<HTMLElement>(".paper .slide-surface")
      ?.focus({ preventScroll: true });
  }
  function contextAction(a: string) {
    action(a);
    closeObjectContext();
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
  const menuAnchor = useRef<HTMLElement | null>(null);
  const pop = (n: string, anchor: HTMLElement) => {
    menuAnchor.current = anchor;
    setMenu(menu === n ? "" : n);
  };
  function reveal() {
    setPanning(false);panDrag.current=null;
    setPalette(false);
    setBoardTool("select");
    setTools((v) => !v);
    setMenu("");
    st.clear();
  }
  const acknowledgedReadability = useRef<Doc | null>(null);
  const [qualityReview,setQualityReview]=useState<Review|null>(null);
  const reviewAbort=useRef<AbortController|null>(null);
  function closeQualityReview(){
    reviewAbort.current?.abort();reviewAbort.current=null;setQualityReview(null);
  }
  useEffect(()=>{
    closeQualityReview();
    return()=>{reviewAbort.current?.abort();reviewAbort.current=null;};
  },[doc.id,!!live,st.session.current]);
  async function manualQualityReview(){
    if(reviewAbort.current)return false;
    const controller=new AbortController(),ticket=st.session.current,snapshot=doc;
    reviewAbort.current=controller;setQualityReview({status:"checking"});
    const signal=controller.signal;
    const findings:QualityFinding[]=[];
    const active=()=>!signal.aborted&&ticket===st.session.current&&reviewAbort.current===controller;
    try{
      const resources=await bounded(checkLesson(snapshot),20000,"Die Ressourcenprüfung",signal);
      signal.throwIfAborted();
      resources.forEach(message=>findings.push({severity:"problem",message}));
      await bounded(readabilityIssues(snapshot,signal,finding=>findings.push(finding)),25000,"Die Lesbarkeitsprüfung",signal);
      signal.throwIfAborted();
      projectionHints(snapshot,finding=>findings.push(finding));
      if(active())setQualityReview({status:"ready",findings});
      return !findings.some(f=>f.severity==="problem");
    }catch(error){
      if(active())setQualityReview({status:"error",message:error instanceof Error?error.message:String(error)});
      return false;
    }finally{
      if(reviewAbort.current===controller){reviewAbort.current=null;controller.abort();}
    }
  }
  function jumpToFinding(finding:QualityFinding){
    const target=doc.slides.findIndex(sl=>sl.id===finding.slideId);
    closeQualityReview();
    if(target<0)return;
    const obj=stackItems(doc,doc.slides[target]).find(i=>i.id===finding.itemId);
    go(target);
    if(obj&&!obj.hidden&&(!live||(!concealed(obj,new Set(st.uncovered))&&shownAt(obj,0)))){
      if(live){setPanning(false);panDrag.current=null;setPalette(false);setBoardTool("select");}
      else setProps(true);
      st.selectIds([obj.id]);
    }
  }
  async function readiness(start = false, signal?: AbortSignal) {
    if(!start)return manualQualityReview();
    try {
      if (start) liveMark("Ressourcenprüfung beginnt");
      const resourceIssues = start
        ? await bounded(
            checkLesson(doc),
            20000,
            "Die Ressourcenprüfung",
            signal,
          )
        : await checkLesson(doc);
      if (start) liveMark("Ressourcenprüfung beendet");
      if (
        start &&
        !resourceIssues.length &&
        acknowledgedReadability.current === doc
      )
        return true;
      if (start) liveMark("Lesbarkeit beginnt");
      const readability = signal
        ? await bounded(
            readabilityIssues(doc, signal),
            25000,
            "Die Lesbarkeitsprüfung",
            signal,
          )
        : await readabilityIssues(doc);
      signal?.throwIfAborted();
      if (start) liveMark("Lesbarkeit beendet");
      const issues = [...resourceIssues, ...readability];
      if (!issues.length) return true;
      setBusy("");
      liveMark("Warnung angefordert");
      const accepted = !!(await ask(
        resourceIssues.length
          ? "Unterrichtsmaterial unvollständig"
          : "Lesbarkeit vor dem Start",
        "Trotzdem präsentieren",
        [],
        issues.join("\n"),
      ));
      liveMark("Warnung beantwortet");
      if (accepted && !resourceIssues.length)
        acknowledgedReadability.current = doc;
      return accepted;
    } catch (error) {
      if (start) throw error;
      report(error);
      return false;
    }
  }
  const preparing = useRef<AbortController | null>(null),
    finishing = useRef(false),
    screenRequest = useRef(0);
  function presentationScreen(
    mode: "enter" | "leave" | "toggle",
  ): Promise<boolean> {
    ++screenRequest.current;
    const native = window.folioDesktop?.presentationScreen;
    if (native) return native(mode);
    const enter =
      mode === "enter" || (mode === "toggle" && !document.fullscreenElement);
    if (
      enter &&
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    )
      return document.documentElement.requestFullscreen().then(
        () => true,
        () => false,
      );
    if (!enter && document.fullscreenElement)
      return document.exitFullscreen().then(() => false);
    return Promise.resolve(false);
  }
  async function present() {
    if (preparing.current || finishing.current) return;
    const controller = new AbortController();
    preparing.current = controller;
    let entered = false,
      stale = false,
      started = false;
    liveMark("Startanforderung");
    try {
      setBusy("Präsentation wird vorbereitet …");
      liveMark("Vollbild angefordert");
      const pending = presentationScreen("enter");
      const request = screenRequest.current;
      const transition = pending.then((active) => {
        entered = active;
        if (active && stale && request === screenRequest.current)
          void presentationScreen("leave").catch(() => {});
      });
      await bounded(transition, 4500, "Der Vollbildwechsel", controller.signal);
      liveMark("Vollbild bereit");
      controller.signal.throwIfAborted();
      const ready = await readiness(true, controller.signal);
      controller.signal.throwIfAborted();
      if (!ready) return;
      setLibrary(false);
      setMenu("");
      setTools(false);
      setPalette(false);
      setBoardTool("select");
      setBlackout(false);
      liveMark("Sitzung wird erstellt");
      st.begin();
      started = true;
      liveMark("Sitzung erstellt");
    } catch (error) {
      if (!controller.signal.aborted) report(error);
      liveMark(
        controller.signal.aborted
          ? "Vorbereitung abgebrochen"
          : "Vorbereitung fehlgeschlagen",
      );
    } finally {
      stale = !started;
      controller.abort();
      // Native enter/leave are ordered commands. Undo the enter even if its reply is pending.
      if (!started && (entered || window.folioDesktop?.presentationScreen))
        await bounded(
          presentationScreen("leave"),
          3500,
          "Die Vollbildrückkehr",
        ).catch(() => {});
      setBusy("");
      preparing.current = null;
      if (!started) restoreLibrary();
    }
  }
  const libraryReturn = useRef<LibraryLocation | null>(null);
  const [libraryLocation, setLibraryLocation] = useState<LibraryLocation>();
  function restoreLibrary() {
    if (!libraryReturn.current) return;
    setLibraryLocation(libraryReturn.current);
    libraryReturn.current = null;
    setLibrary(true);
  }
  function requestExit(){
    if(pilotMode()){setExit(true);return;}
    const summary=st.liveChanges();
    if(!summary.changed){void finish("discard");return;}
    setExitDetails(summary.details);setExit(true);
  }
  useEffect(()=>{
    if(directPresentation===null)return;
    if(liveMode||library||doc.id!==directPresentation)return;
    setDirectPresentation(null);void present();
  },[directPresentation,liveMode,library,doc.id]);
  async function finish(result: "apply" | "discard" | "copy") {
    if (finishing.current) return;
    let name: string | undefined;
    if (result === "copy") {
      const r = await ask("Unterrichtsfassung speichern", "Speichern", [
        {
          name: "name",
          label: "Name der Unterrichtsfassung",
          initial: doc.name + " – Unterrichtsfassung " + new Intl.DateTimeFormat("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date()),
        },
      ]);
      if (!r) return;
      name = r.name;
    }
    if (pilotMode()) {
      location.reload();
      return;
    }
    finishing.current = true;
    liveMark("Beenden angefordert");
    try {
      setExit(false);
      setBusy("Präsentation wird beendet …");
      if (window.folioDesktop?.presentationScreen || document.fullscreenElement)
        await bounded(
          presentationScreen("leave"),
          3500,
          "Die Vollbildrückkehr",
        ).then(
          () => liveMark("Vollbildrückkehr bestätigt"),
          () => liveMark("Vollbildrückkehr ohne Bestätigung"),
        );
      setPalette(false);
      setBoardTool("select");
      setBlackout(false);
      st.finish(result, name);
      restoreLibrary();
      setPresenter(null);
      setExit(false);
      setTools(false);
      setMenu("");

      liveMark("Rückkehr in den Editor");
    } finally {
      finishing.current = false;
      setBusy("");
    }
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
  function add(tool: Item["kind"] | "wallClock", shape?: Shape) {
    const kind = tool === "wallClock" ? "timer" : tool;
    const obj = item(kind, {
      x: Math.round(doc.width * 0.16),
      y: Math.round(doc.height * 0.22),
      ...(shape ? { shape } : {}),
      ...(["line", "arrow"].includes(shape ?? "")
        ? { h: 32, strokeWidth: 5 }
        : {}),
    });
    styleItem(obj, doc.design);
    if (tool === "wallClock")
      Object.assign(obj, { wallClock: true, w: 292, h: 116, color: "#30382f" });
    if (kind === "timer" && liveMode) Object.assign(obj, widgetScope("temporary-slide"));
    st.editSlide((s) => s.items.push(placeItem(obj, s, doc)));
    st.selectIds([obj.id]);
    setMenu("");
    if (kind === "text") st.setEditing(obj.id);
  }
  // A slow import also expires when the teacher leaves and returns to a slide.
  const importEpoch = useRef(0);
  useLayoutEffect(() => {
    importEpoch.current++;
  }, [doc.id, s.id, st.session.current]);
  useLayoutEffect(()=>{setMaxApp("");},[doc.id,st.session.current]);
  useLayoutEffect(()=>{if(maxApp&&!st.stack.some(obj=>obj.id===maxApp))setMaxApp("");},[maxApp,st.stack]);
  function importGuard() {
    const epoch = importEpoch.current;
    return () => {
      if (importEpoch.current !== epoch) throw new DOMException("Import beendet.", "AbortError");
    };
  }
  function reportImport(error: unknown, projectedHint?: string) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    report(activeView.current.live && projectedHint ? projectedHint : error);
  }
  function reportExport(error: unknown) {
    report(activeView.current.live
      ? "Die Datei konnte nicht exportiert werden. Bitte einen anderen Speicherort wählen und erneut versuchen."
      : error);
  }
  async function importImages(files: File[], background = false) {
    if (!files.length) return;
    try {
      const check = importGuard();
      const assets: Record<string, string> = {},
        items: Item[] = [];
      for (const file of files) {
        const { src, element } = await imageResource(file, doc);
        check();
        assets[element.asset!] = src;
        element.x = element.y = 80 + items.length * 20;
        items.push(element);
      }
      st.change((d) => {
        Object.assign(d.media, assets);
        const target = d.slides.find((sl) => sl.id === s.id);
        if (!target) throw Error("Die Zielfolie ist nicht mehr geöffnet.");
        if (background) target.bgAsset = items[0].asset;
        else target.items.push(...items);
      });
      if (background) st.clear();
      else {
        if (liveMode) setTools(true);
        st.selectIds(items.map((i) => i.id));
      }
    } catch (e) {
      reportImport(e,"Bild konnte nicht geöffnet werden. Bitte Dateiformat und Bilddaten prüfen.");
    }
  }
  async function importPDF(file: File) {
    try {
      const check = importGuard();
      const result = await pdfResources(file, doc, ask, false, liveMode?"PDF-Dokument":file.name,check);
      check();
      if (!result) return;
      st.change((d) => {
        const target = d.slides.findIndex((sl) => sl.id === s.id);
        if (target < 0) throw Error("Zielfolie nicht mehr verfügbar.");
        Object.assign(d.media, result.media);
        d.slides[target].items.push(...result.items);
        d.slides.splice(target + 1, 0, ...result.slides);
      });
      if (result.slides.length) go(index + 1);
      else st.selectIds(result.items.map((it) => it.id));
    } catch (error) {
      reportImport(error,"PDF konnte nicht geöffnet werden. Bitte Seiten und Dateiformat prüfen.");
    }
  }
  async function importWorksheet(file: File) {
    try {
      const check = importGuard();
      let result: Awaited<ReturnType<typeof worksheetImageResources>> | null=null;
      if(/\.goodnotes$/i.test(file.name)){
        throw Error("In Goodnotes als PDF exportieren; ganze Ordner können als PDF-ZIP importiert werden.");
      }else if(/\.zip$/i.test(file.name)){
        result=await readPDFBundle(file,doc,check,true,liveMode);
      }else if(/\.pptx$/i.test(file.name)){
        result=await importPowerPoint(file,doc,ask,check);
      }else if(/\.docx$/i.test(file.name)){
        if(!(await ask("Word-Inhalte übernehmen","Importieren",[],
          "Absätze, Tabellenwerte und unterstützte Bilder werden als editierbare Bausteine übernommen, nicht das ursprüngliche Seitenlayout. Für Layouttreue PDF verwenden.")))return;
        check();result=await wordResources(file,doc,check,liveMode?"Arbeitsblatt":file.name);
      }else if(file.type==="application/pdf"||/\.pdf$/i.test(file.name)){
        const pdf=await openPDF(file);
        try{
          check();
          const answer=await ask("Arbeitsblatt zerlegen","Importieren",[
            {name:"pages",label:"Seiten (leer für alle)",optional:true,initial:""},
            {name:"as",label:"Bausteine",initial:"tiles",options:[
              {value:"tiles",label:"Visuelle Ausschnitte (Original erhalten)"},
              {value:"text",label:"Editierbare PDF-Textbausteine (Original erhalten)"},
            ]},
          ],(liveMode ? "Arbeitsblatt" : file.name)+" · "+pdf.numPages+" Seiten");
          if(!answer)return;
          check();
          result=await worksheetPDFResources(pdf,liveMode?"Arbeitsblatt":file.name,answer.pages,doc,answer.as==="text"?"text":"tiles",check);
        }finally{await pdf.destroy()}
      }else{
        const {src}=await imageResource(file,doc);
        check();result=await worksheetImageResources(src,liveMode?"Arbeitsblatt":file.name,doc);
      }
      check();
      if(!result)return;
      const output=result;
      st.change(d=>{
        const target=d.slides.findIndex(sl=>sl.id===s.id);
        if(d.id!==doc.id||target<0)throw Error("Zielfolie nicht mehr verfügbar.");
        Object.assign(d.media,output.media);
        d.slides.splice(target+1,0,...output.slides);
      });
      if(output.slides.length)go(index+1);
    }catch(error){reportImport(error,"Arbeitsblatt konnte nicht geöffnet werden. Bitte das Dateiformat prüfen oder eine PDF-Fassung verwenden.");}
  }
  async function dropFiles(
    files: DropFile[],
    position: { x: number; y: number },
  ) {
    try {
      const check = importGuard();
      if(files.some(({file,directory})=>!directory&&/\.goodnotes$/i.test(file.name))){
        report("Goodnotes bitte als PDF exportieren. Ganze Ordner können als PDF-ZIP eingefügt werden.");return;
      }
      const result = await readDrop(files, doc, ask, position, check, liveMode);
      check();
      if (!result) return;
      st.change((d) => {
        const target = d.slides.findIndex((sl) => sl.id === s.id);
        if (d.id !== doc.id || target < 0)
          throw Error("Die Zielfolie ist nicht mehr geöffnet.");
        Object.assign(d.media, result.media);
        d.slides[target].items.push(...result.items);
        d.slides.splice(target + 1, 0, ...result.slides);
      });
      if (result.items.length) {
        if (liveMode) setTools(true);
        st.clear();
        st.selectIds(result.items.map((it) => it.id));
      } else if (result.slides.length) go(index + 1);
    } catch (error) {
      reportImport(error,"Datei konnte nicht eingefügt werden. Bitte Format und Vollständigkeit prüfen.");
    }
  }
  async function exportPDF(d: Doc, initial = "") {
    setMenu("");
    try {
      const r = await ask(
        "Als PDF exportieren",
        "Exportieren",
        [
          {
            name: "pages",
            label: "Folien (leer für alle)",
            optional: true,
            initial,
          },
          {name:"edition",label:"Fassung",initial:d.slides.some(sl=>sl.items.some(it=>it.cover||it.hidden||partKeys(it).length))?"student":"full",options:[
            ...(liveMode&&d===doc?[{value:"visible",label:"Sichtbarer Stand der aktuellen Folie"}]:[]),
            {value:"full",label:"Vollständig / Lösungsfassung"},
            {value:"student",label:"Schülerfassung (verdeckte Lösungen auslassen)"},
          ]},
          ...(window.folioDesktop?.renderPDF?[{name:"layout",label:"Seitenlayout",initial:"1",options:[
            {value:"1",label:"Eine Folie pro Seite"},
            {value:"2",label:"Handout – zwei Folien auf A4"},
            {value:"4",label:"Handout – vier Folien auf A4"},
          ]}]:[]),
        ],
        [
          d.name + " · " + d.slides.length + " Folien",
          "Schülerfassung: Verdeckte oder ausgeblendete Elemente und abhängige Daten werden ausgelassen. Einblendschritte allein verbergen im PDF keine Lösungen.",
          ...(await readabilityIssues(d)),
        ].join("\n"),
      );
      if (!r) return;
      let pages: number[];
      try {
        pages = slideNumbers(r.pages, d.slides.length);
      } catch (error) {
        report(error);
        return;
      }
      const handout=r.layout==="2"?2:r.layout==="4"?4:1;
      if(r.edition==="visible"){
        const state=visibleResult(doc,s,[],new Set(st.uncovered),step);
        d=await sealExportImages(studentPDF(resultDocument(doc,[state])));
        pages=[0];
      }
      if(r.edition==="student")d=await sealExportImages(studentPDF(d));
      await prepareCardFonts(d.slides.flatMap(sl => sl.items.flatMap(it => it.workshop ? [it.workshop] : [])));
      ({doc:d,pages}=methodPages(d,pages));
      if(handout!==1)d={...d,name:d.name+" – Handout"};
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
        d.slides.some((sl) =>
          sl.items.some((it) => it.pdfAsset || it.ink?.tool === "marker"),
        )
      ) {
        let bytes: Uint8Array | undefined;
        try {
          const { planPrint, compose } = await import("./pdf-compose");
          const plan = planPrint(d, pages);
          // Each DOM slice contains the resolved stack, including inherited items.
          const slices = printLayers(d,plan.slices);
          await render(
            { ...d, slides: slices },
            slices.map((_, i) => i),
          );
          bytes = await compose(d, plan, await api.printLayers());
        } catch (error) {
          await render(d, pages);
          report(
            "Diese PDF-Auswahl verwendet für importierte Seiten die hochauflösende Vorschau." +
              (!activeView.current.live && error instanceof Error ? " " + error.message : ""),
          );
        }
        if(handout!==1)bytes=await imposeHandout(bytes??await api.renderPDF(),handout,d.name);
        await api.savePDF(d.name, bytes);
      } else {
        await render(d, pages);
        if (api) await api.savePDF(d.name,handout!==1?await imposeHandout(await api.renderPDF(),handout,d.name):undefined);
        else window.print();
      }
    } catch (e) {
      reportExport(e);
    } finally {
      setPrint(null);
    }
  }
  async function slideAction(a: string) {
    setContext(null);
    setMenu("");
    const first = doc.slides.findIndex((sl) => chosen.includes(sl.id));
    const last = doc.slides
      .map((sl) => chosen.includes(sl.id))
      .lastIndexOf(true);
    if (a === "template") {
      const result = await ask(
        "Folie als Vorlage speichern",
        "Speichern",
        templateFields(doc.slides[first].name),
        "Links zu anderen Folien werden für diese einzelne Vorlage gelöst.",
      );
      if (result) {
        const saved = makeTemplate(
          doc,
          doc.slides[first].id,
          result.name,
          result.category,
        );
        st.update((w) => ({
          ...w,
          entries: [
            ...w.entries,
            { doc: saved, touched: Date.now(), folder: "", favorite: false },
          ],
        }));
      }
      return;
    }
    if (a === "templates") {
      setTemplates(true);
      return;
    }
    const label = chosen.length === 1 ? "Folie" : "Folien";
    if (a === "copy") {
      slideClip.current = captureSlides(doc, chosen);
      clipKind.current = "slides";
      menuCopy.current = true;
      try {
        document.execCommand("copy");
      } finally {
        menuCopy.current = false;
      }
    }
    if (a === "duplicate") pasteSlides(captureSlides(doc, chosen), last + 1);
    if (a === "paste" && slideClip.current)
      pasteSlides(slideClip.current, last + 1);
    if (a === "project")
      await exportProject(selectionProject(captureSlides(doc, chosen))).catch(
        reportExport,
      );
    if (a === "pdf")
      await exportPDF(
        doc,
        doc.slides
          .flatMap((sl, n) => (chosen.includes(sl.id) ? [n + 1] : []))
          .join(","),
      );
    if (
      a === "delete" &&
      chosen.length < doc.slides.length &&
      (await ask(
        label + " löschen?",
        "Löschen",
        [],
        chosen.length +
          " " +
          label +
          ". Verweise auf gelöschte Folien werden gelöst. Rückgängig stellt beides wieder her.",
      ))
    ) {
      st.change((d) => removeSlides(d, chosen));
      go(Math.min(first, doc.slides.length - chosen.length - 1));
    }
    if (a === "up" && first > 0) relocate(chosen, first - 1);
    if (a === "down" && last < doc.slides.length - 1)
      relocate(chosen, last - chosen.length + 2);
  }
  function format(cmd: string) {
    if (editing) {
      document.execCommand(cmd);
      return;
    }
    if (!it || it.locked) return;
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
    const remove=st.stack.filter(o=>selected.includes(o.id)).every(o=>
      o.html?.startsWith(open)&&o.html.endsWith(close));
    st.editElements(items=>items.forEach(o=>{
      if(!selected.includes(o.id)||o.locked||!(o.kind==="text"||o.kind==="shape"))return;
      const html=o.html??"";
      const applied=html.startsWith(open) && html.endsWith(close);
      if(!remove&&applied)return;
      const next = remove
        ? html.slice(open.length, -close.length)
        : open + (tag === "ul" ? "<li>" + html + "</li>" : html) + close;
    o.html=cleanHTML(next);
    }));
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
      if (context || target.closest(".floating")) return;
      if (
        target.closest("audio,video") &&
        [" ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
      )
        return;
      if (target.closest("button") && (e.key === " " || e.key === "Enter"))
        return;
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      ) {
        if (e.key === "Escape") target.blur();
        return;
      }
      if (
        !liveMode &&
        it?.kind === "shape" &&
        !it.locked &&
        selected.length === 1 &&
        !blackout &&
        boardTool === "select" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.isComposing &&
        [...e.key].length === 1 &&
        (!target.closest(".filmstrip,.inspector,dialog,.context-menu") ||
          !!target.closest(".insert-tools"))
      ) {
        e.preventDefault();
        labelSeed.current = true;
        st.setEditing(it.id);
        const first = document.createElement("span");
        first.textContent = e.key;
        st.editText(it.id, first.innerHTML);
        return;
      }
      const command =
        liveMode && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing
          ? presentationKey(e.key)
          : undefined;
      if (command === "blackout") {
        e.preventDefault();
        if (!e.repeat) setBlackout((v) => !v);
        return;
      }
      if (blackout) {
        e.preventDefault();
        setBlackout(false);
        return;
      }
      if (maxApp && e.key === "Escape") {e.preventDefault();setMaxApp("");return;}
      if (panning && e.key === "Escape") {
        e.preventDefault();
        setPanning(false);panDrag.current=null;setMenu("");
        return;
      }
      if (palette && e.key === "Escape") {
        e.preventDefault();
        setBoardTool("select");
        setPalette(false);
        return;
      }
      const movingObject =
        liveObjects && tools && selected.length > 0 && e.key.startsWith("Arrow");
      if (!movingObject && (command === "next" || command === "previous")) {
        e.preventDefault();
        advance(command === "previous" ? -1 : 1);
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
        if(editing||selected.length){st.clear();return;}
        if(activeValues){setActiveValues(undefined);return;}
        if(tools){setTools(false);setMenu("");return;}
        if(liveZoom>1){zoomLive(1);return;}
        requestExit();
        return;
      }
      if (command === "tools") {
        e.preventDefault();
        if (!e.repeat) reveal();
        return;
      }
      if (liveMode && (!liveObjects || (!tools && !selected.length))) {
        if (cmd && (k === "z" || k === "y")) {
          e.preventDefault();
          st.undo(e.shiftKey || k === "y");
        }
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
      const onThumb = !!target.closest(".filmstrip");
      if (onThumb && (k === "delete" || k === "backspace")) {
        e.preventDefault();
        void slideAction("delete");
        return;
      }
      if (cmd && k === "g" && selected.length) {
        e.preventDefault();
        action(e.shiftKey ? "ungroup" : "group");
        return;
      }
      if (cmd && (k === "v" || k === "c")) return; // The native paste event carries screenshot bytes.
      if (cmd && ["d", "a"].includes(k) && onThumb) {
        e.preventDefault();
        if (k === "a") setPicked(doc.slides.map((sl) => sl.id));
        else void slideAction("duplicate");
        return;
      }
      if (cmd && ["z", "y", "d", "a"].includes(k)) {
        e.preventDefault();
        if (k === "z" || k === "y") st.undo(e.shiftKey || k === "y");
        else if (k === "a") {
          const revealed = liveMode ? new Set(st.uncovered) : undefined;
          st.selectMany(
            st.stack
              .filter((i) => shownAt(i, liveMode ? step : undefined) && !concealed(i, revealed)&&!suppressedLive.has(i.id))
              .map((i) => i.id),
            false,
          );
        } else action("duplicate");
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
        !liveMode &&
        ["ArrowRight", "PageDown", "ArrowLeft", "PageUp"].includes(e.key)
      ) {
        e.preventDefault();
        advance(["ArrowLeft", "PageUp"].includes(e.key) ? -1 : 1);
      }
    };
    const copy = (e: ClipboardEvent) => {
      if (liveMode && !liveObjects) return;
      const el = e.target instanceof Element ? e.target : null;
      if (
        !menuCopy.current &&
        (library ||
          exit ||
          request ||
          keys ||
          busy ||
          applications ||
          el?.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      if (!menuCopy.current) {
        if (el?.closest(".filmstrip")) {
          slideClip.current = captureSlides(doc, chosen);
          clipKind.current = "slides";
        } else if (selected.length) {
          action("copy");
          clipKind.current = "items";
        } else return;
      }
      clipToken.current = uid();
      e.clipboardData?.setData(
        "application/x-folio-selection",
        clipToken.current,
      );
      e.clipboardData?.setData(
        "text/plain",
        clipKind.current === "slides"
          ? doc.name
          : it?.html?.replace(/<[^>]+>/g, "") ||
              it?.app?.name ||
              "Folio-Element",
      );
      e.preventDefault();
    };
    const paste = (e: ClipboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (
        library ||
        exit ||
        request ||
        keys ||
        busy ||
        applications ||
        document.querySelector("dialog[open]") ||
        target?.closest("input,textarea,select")
      )
        return;
      const data = e.clipboardData,
        transferred = Array.from(data?.files ?? []);
      const files = (
        transferred.length
          ? transferred
          : Array.from(data?.items ?? [])
              .filter((i) => i.kind === "file")
              .map((i) => i.getAsFile())
      ).filter((f): f is File => !!f && !!imageType(f));
      const editTarget = target?.closest("[contenteditable=true]");
      const folioSelection =
        !!clipToken.current &&
        data?.getData("application/x-folio-selection") === clipToken.current;
      const macPaste =
        e.isTrusted && !editTarget && !folioSelection
          ? window.folioDesktop?.pasteImages
          : undefined;
      if (files.length) e.preventDefault();
      if (files.length || macPaste) {
        const session = st.session.current;
        void (async () => {
          let native: File[] = [];
          try {
            native = ((await macPaste?.()) ?? []).map(
              ({ name, mime, data }) => new File([data], name, { type: mime }),
            );
          } catch (error) {
            if (!files.length) report(error);
          }
          if (
            session !== st.session.current ||
            (!native.length && !files.length)
          )
            return;
          if (editing) st.setEditing(null);
          await importImages(native.length ? native : files);
        })();
        return;
      }
      if ((liveMode && !liveObjects) || editTarget || !folioSelection) return;
      if (clipKind.current === "slides" && slideClip.current) {
        e.preventDefault();
        void slideAction("paste");
      } else if (clipKind.current === "items") {
        e.preventDefault();
        action("paste");
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    window.addEventListener("copy", copy);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
      window.removeEventListener("copy", copy);
    };
  });
  const [aiming,aim]=useState<string>();
  useEffect(()=>aim(undefined),[s.id,liveMode,doc.id]);
  function livingAction(id:string,command:LivingAction){
    setContext(null);
    const obj=st.stack.find(i=>i.id===id);
    const owner=obj?.living??id;
    if(command==="whole"||command==="single"){
      st.clear();
      if(command==="whole")st.selectIds(st.stack.filter(i=>i.id===owner||i.living===owner).map(i=>i.id));
      return;
    }
    let add="";
    st.change(d=>{
      const sl=d.slides[index],host=sl.items.find(i=>i.id===owner&&i.workshop?.mode==="living");
      if(!host||host.locked)return;
      if(command==="statement"){
        const c=statement(d,sl,host);sl.items.push(c);add=c.id;
      }else{
        const c=sl.items.find(i=>i.id===id&&i.statement);
        if(!c||c.locked)return;
        detach(sl,id);
        if(command==="tray")Object.assign(c,statement(d,sl,host,c));
      }
    });
    if(add){st.selectIds([add]);labelSeed.current=false;st.setEditing(add);}
  }
  function takeMaterials(owner?:string){
    setContext(null);
    st.change(d=>{adopt(d,d.slides[index],selected,owner);});
    st.clear();
  }
  function bindPoint(binding?:Binding){
    aim(undefined);if(binding)st.change(d=>{attach(d,d.slides[index],binding);});
  }
  const edit = {
    livingAction,aiming,bindPoint,
    selected,
    select: st.select,
    selectMany: st.selectMany,
    transform: (changes: import("./transform").Changes) =>
      st.editElements((items) => {
        if (items.some((i) => changes.has(i.id) && i.locked)) return;
        for (const it of items) {
          const patch = changes.get(it.id);
          if (patch) Object.assign(it, patch);
        }
      }),
    pasteMenu: (x: number, y: number) => openContext("item", x, y),
    clear: st.clear,
    move: st.move,
    text: st.editText,
    editing,
    setEditing: st.setEditing,
    menu: (id: string, x: number, y: number, quick = false) => {
      if (!selected.includes(id)) st.select(id);
      if (quick) st.setEditing(null);
      openContext("item", x, y, undefined, quick ? id : undefined);
    },
    snap,
  };
  const scale = fitScale * (liveMode ? liveZoom : zoom);
  const fileActions = (
    <>
      <button
        onClick={() => {
          setMenu("");
          void readiness();
        }}
      >
        <Check />
        Unterrichtsbereitschaft prüfen
      </button>{" "}
      <button onClick={() => exportPDF(doc)}>
        <FileDown />
        PDF exportieren
      </button>
      <button
        onClick={() => {
          void exportProject(doc).catch(reportExport);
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
        {chosen.length === 1 ? "Folie kopieren" : "Folien kopieren"}
      </button>
      {slideClip.current && (
        <button onClick={() => slideAction("paste")}>Folien einfügen</button>
      )}
      <button onClick={() => slideAction("duplicate")}>
        <Copy />
        {chosen.length === 1 ? "Folie duplizieren" : "Folien duplizieren"}
      </button>
      <button
        disabled={chosen.includes(doc.slides[0].id)}
        onClick={() => slideAction("up")}
      >
        <ArrowUp />
        Nach links
      </button>
      <button
        disabled={chosen.includes(doc.slides.at(-1)!.id)}
        onClick={() => slideAction("down")}
      >
        <ArrowDown />
        Nach rechts
      </button>
      {!live && (
        <>
          <button
            disabled={chosen.length !== 1}
            onClick={() => slideAction("template")}
          >
            Als Vorlage speichern
          </button>
          <button onClick={() => slideAction("templates")}>
            Vorlage einfügen
          </button>
        </>
      )}
      <details>
        <summary>Auswahl exportieren</summary>
        <button onClick={() => slideAction("pdf")}>Als PDF</button>
        <button onClick={() => slideAction("project")}>
          Als Folio-Projekt
        </button>
      </details>
      <button
        disabled={chosen.length === doc.slides.length}
        onClick={() => slideAction("delete")}
      >
        <Trash2 />
        {chosen.length === 1 ? "Folie löschen" : "Folien löschen"}
      </button>
    </div>
  );
  const [opacityPreview, setOpacityPreview] = useState<number | null>(null);
  const [cell, setCell] = useState<CellSelection | null>(null);
  const selectedTable =
    cell && selected.includes(cell.id)
      ? st.stack.find((i) => i.id === cell.id)?.table
      : null;
  const activeCell =
    cell && selectedTable ? validRange(cell, selectedTable) : null;
  useLayoutEffect(() => {
    if (
      cell &&
      (!activeCell || JSON.stringify(cell) !== JSON.stringify(activeCell))
    )
      setCell(activeCell);
  }, [cell, selectedTable, selected]);
  useEffect(() => {
    if (!liveMode || tools || !activeCell) return;
    const away = (e: PointerEvent) => {
      if (
        !(e.target instanceof Element) ||
        e.target.closest("[data-board-keyboard],.table-object,.floating,.transform-frame,.object-quick,.app-grip")
      )
        return;
      const previous = document.activeElement;
      if (
        previous instanceof HTMLTextAreaElement &&
        previous.closest(".table-object")
      )
        previous.blur();
      setCell(null);
      st.clear();
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [liveMode, tools, activeCell?.id]);
  const [picker, setPicker] = useState<{
    anchor: HTMLElement;
    table?: Item;
    editId?: string;
    range?: CellSelection | null;
  } | null>(null);
  const [mapping, setMapping] = useState<{
    type: ChartType;
    rows: number[];
    cols: number[];
    fixed: boolean;
    initial: Mapping;
  } | null>(null);
  const [panel, setPanel] = useState<{ id: string; field?: string } | null>(
    null,
  );
  const [timerSettingsId,setTimerSettingsId]=useState<string|null>(null);
  const [phaseSettingsId,setPhaseSettingsId]=useState<string|null>(null);
  const phaseSettingsItem=!liveMode&&phaseSettingsId?st.stack.find(obj=>obj.id===phaseSettingsId&&!obj.locked&&obj.kind==="app"&&supportsPreparedPhases(obj.app)):undefined;
  function savePhaseSettings(id:string,plan:PhasePlan){
    try{
      if(liveMode||!validPhasePlan(plan))throw Error("Arbeitsphasen können nur in der Vorbereitung gespeichert werden.");
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id),obj=target&&stackItems(d,target).find(i=>i.id===id);
        if(!obj||obj.locked||!supportsPreparedPhases(obj.app))throw Error("Arbeitsphasen nicht mehr verfügbar.");
        obj.phasePlan=structuredClone(plan);
      });
      setPhaseSettingsId(null);
    }catch(error){report(error);}
  }
  const [measurementId,setMeasurementId]=useState<string|null>(null);
  const suppressedLive=liveMode?hiddenDataSources(doc,s,new Set(st.uncovered),step):new Set<string>();
  const visibleLiveItem=(id:string|null)=>liveMode&&id?st.stack.find(obj=>obj.id===id&&!obj.locked&&shownAt(obj,step)&&!concealed(obj,new Set(st.uncovered))&&!suppressedLive.has(obj.id)):undefined;
  const timerSettings=liveMode?visibleLiveItem(timerSettingsId):st.stack.find(obj=>obj.id===timerSettingsId&&!obj.locked),measurementItem=visibleLiveItem(measurementId);
  function rawTarget(obj:Item|undefined){
    const sourceId=obj?.chart?.source?.table;if(!sourceId)return undefined;
    const all=doc.slides.flatMap(sl=>sl.items);const source=all.find(i=>i.id===sourceId);
    if(!source?.statisticsSource)return undefined;
    const raw=all.find(i=>i.id===source.statisticsSource!.table&&i.kind==="table"&&!i.statisticsSource);
    if(!raw?.table||raw.locked)return undefined;
    const n=st.stack.some(i=>i.id===raw.id)?index:doc.slides.findIndex(sl=>sl.items.some(i=>i.id===raw.id));
    if(n<0||concealed(raw,new Set(st.uncovered))||!shownAt(raw,n===index?step:0)||hiddenDataSources(doc,doc.slides[n],new Set(st.uncovered),n===index?step:0).has(raw.id))return undefined;
    return {n,id:raw.id};
  }
  function openRaw(obj:Item){const target=rawTarget(obj);if(!target)return;setMeasurementId(null);setPanel(null);if(target.n!==index)go(target.n);st.selectIds([target.id]);setTools(true);}
  function openMeasurements(id:string){
    setContext(null);setPanel(null);setMeasurementId(id);
  }
  function saveTimerSettings(id:string,patch:Partial<Item>){
    st.change(d=>{
      const obj=stackItems(d,d.slides[index]).find(i=>i.id===id&&i.kind==="timer"&&!i.locked);
      if(!obj)throw Error("Timer ist nicht mehr verfügbar.");
      Object.assign(obj,patch);
    });
    if(patch.sound)st.prepareTimerSound();
    setTimerSettingsId(null);
  }
  function shortcut(obj:Item):Shortcut|undefined{
    if(selected.length!==1)return;
    const run=(fn:()=>void)=>()=>{setContext(null);fn();};
    if(obj.statement&&!obj.locked)return {icon:ArrowRight,label:"Bezug",title:"Punkt oder Bereich zuordnen",run:run(()=>aim(obj.id))};
    if(obj.workshop?.mode==="living")return {icon:Plus,label:"Aussage",title:"Aussage hinzufügen",run:run(()=>livingAction(obj.id,"statement"))};
    if(obj.kind==="timer"&&!obj.wallClock)return {icon:Timer,label:"Timer",title:"Timer einstellen",run:run(()=>setTimerSettingsId(obj.id))};
    if(isLine(obj))return {icon:Type,label:"Beschriften",title:"Pfeilbeschriftung bearbeiten",run:run(()=>{labelSeed.current=false;st.setEditing(obj.id);})};
    if(obj.kind==="image")return {icon:ImageIcon,label:"Ausschnitt",title:"Ausschnitt / Text erkennen",run:run(()=>void clipSelected())};
    if(obj.kind==="camera"&&stills.has(obj.id))return {icon:Camera,label:"Vergleichen",title:"Standbild vergleichen",run:run(()=>void compareCamera(obj.id))};
    if(obj.kind==="table"&&obj.table&&!obj.table.ratings&&!obj.statisticsSource)return {icon:Table2,label:"Auswerten",title:"Messwerte auswerten",run:run(()=>openStatistics(obj))};
    if(obj.chart?.life)return {icon:ChartLine,label:"Linien",title:"Linien und Achsen",run:run(()=>window.dispatchEvent(new CustomEvent("folio-life",{detail:obj.id})))};
    if(obj.chart){
      if(liveMode&&!obj.chart.sourceMissing)return {icon:ChartLine,label:"Messwert",title:"Messwert hinzufügen",run:run(()=>openMeasurements(obj.id))};
      return {icon:ChartLine,label:"Diagramm",title:"Diagramm bearbeiten",run:run(()=>setPanel({id:obj.id}))};
    }
    if(obj.kind==="app"||obj.kind==="video")return {icon:Maximize2,label:"Maximieren",run:run(()=>setMaxApp(obj.id))};
    // Card creation already has its own one-tap button on the board.
    // Use this same ring slot for a snapshot. All other methods keep their
    // specific shortcut and offer snapshots through the object context menu.
    if(!pilotMode()&&(obj.workshop||obj.table?.ratings||obj.valueSource))
      return {icon:BookmarkPlus,label:"Stand",title:"Zwischenstand festhalten",run:()=>remember(selected)};
    if(obj.valueSquare?.triangle)return {icon:SlidersHorizontal,label:"Raster",title:"Dreieck gestalten",run:run(()=>window.dispatchEvent(new CustomEvent("folio-triangle",{detail:obj.id})))};
    if(obj.valueSquare?.positions.length){
      const on=obj.valueSquare.positions.every(v=>v.hatch);
      return {icon:Square,label:on?"Ohne Muster":"Schraffur",title:"Schraffierung aller Gruppen umschalten",
        run:run(()=>updateValues(obj.id,{type:"allHatch",value:!on}))};
    }
    if(canStartRelation(obj,st.stack))return {icon:ArrowRight,label:"Verbinden",title:"Mit bestehender Karte verbinden",run:run(()=>void connectExisting(obj.id))};
  }
  function addLiveMeasurement(id:string,input:Measurement){
    let result:string[]|undefined;
    st.change(d=>{
      if(!stackItems(d,d.slides[index]).some(i=>i.id===id))throw Error("Diagramm ist nicht mehr auf dieser Folie verfügbar.");
      result=appendMeasurement(d,id,input);
    });
    if(!result)throw Error("Messwert wurde nicht übernommen.");
    return result;
  }
  function connectDirect(from:string,to:string){
    try{
      let added:string|undefined;
      st.change(d=>{
        const current=activeView.current,slide=d.slides.find(sl=>sl.id===current.slideId);
        if(!slide||d.id!==current.docId)throw Error("Zielfolie nicht mehr verfügbar.");
        const stack=stackItems(d,slide),source=stack.find(o=>o.id===from),target=stack.find(o=>o.id===to);
        const allowed=(o:Item)=>canStartRelation(o,stack)&&(!current.live||(!concealed(o,new Set(current.uncovered))&&shownAt(o,current.step)));
        if(!source||!target||!allowed(source)||!allowed(target))throw Error("Bitte zwei sichtbare Karten wählen.");
        const edge=connectRelation(d,stack,source,target);slide.items.unshift(edge);added=edge.id;
      });
      if(added){setContext(null);st.selectIds([added]);}
    }catch(error){report(error);}
  }
  async function connectExisting(id:string){
    const ticket=st.session.current,slideId=s.id,docId=doc.id;
    const allowed=(obj:Item)=>canStartRelation(obj,st.stack)&&(!liveMode||(!concealed(obj,new Set(st.uncovered))&&shownAt(obj,step)));
    const targets=st.stack.filter(obj=>obj.id!==id&&allowed(obj));
    setContext(null);
    if(!targets.length){report("Keine weitere geeignete Karte auf dieser Folie.");return;}
    try{
      const answer=await ask("Karten verbinden","Pfeil einfügen",[{name:"target",label:"Zielkarte",initial:targets[0].id,options:targets.map((obj,i)=>({value:obj.id,label:(i+1)+" · "+(obj.html?.replace(/<[^>]*>/g," ").trim().slice(0,80)||"Karte")}))}],"Die vorhandenen Karten bleiben unverändert.");
      if(!answer||ticket!==st.session.current||activeView.current.docId!==docId||activeView.current.slideId!==slideId)return;
      let added:string|undefined;
      st.change(d=>{
        const slide=d.slides.find(sl=>sl.id===slideId);
        if(!slide||d.id!==docId)throw Error("Zielfolie nicht mehr verfügbar.");
        const stack=stackItems(d,slide),source=stack.find(obj=>obj.id===id),target=stack.find(obj=>obj.id===answer.target);
        const current=activeView.current;
        const usable=(obj:Item)=>canStartRelation(obj,stack)&&(!current.live||(!concealed(obj,new Set(current.uncovered))&&shownAt(obj,current.step)));
        if(!source||!target||!usable(source)||!usable(target))throw Error("Karten nicht mehr verfügbar.");
        const edge=connectRelation(d,stack,source,target);slide.items.unshift(edge);added=edge.id;
      });
      if(added)st.selectIds([added]);
    }catch(error){report(error);}
  }
  function addRelationCard(id:string){
    try{
      let added:string|undefined;
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);
        if(!target)throw Error("Zielfolie nicht mehr verfügbar.");
        const stack=stackItems(d,target),source=stack.find(i=>i.id===id);
        if(!source||!canStartRelation(source,stack)||(liveMode&&(concealed(source,new Set(st.uncovered))||!shownAt(source,step))))
          throw Error("Diese Karte kann nicht erweitert werden.");
        const pair=extendRelation(d,stack,source);
        target.items.push(...pair);added=pair[1].id;
      });
      if(added){setContext(null);st.selectIds([added]);}
    }catch(error){report(error);}
  }
  useEffect(() => {
    setTimerSettingsId(null);setMeasurementId(null);setPhaseSettingsId(null);
    setPanel(null);
    setPicker(null);
    setMapping(null);
  }, [doc.id, s.id, liveMode, boardTool]);
  const editingChart =
    panel && st.stack.find((i) => i.id === panel.id && !i.locked&&(!liveMode||!!visibleLiveItem(i.id)));
  const chartAnchor =
    editingChart &&
    area.current?.querySelector<HTMLElement>(
      '[data-item="' + CSS.escape(editingChart.id) + '"]',
    );
  const closePicker = () => {
    setMapping(null);
    setPicker(null);
  };
  function remapSource() {
    if (!editingChart?.chart?.source || !chartAnchor) return;
    const c = editingChart.chart,
      b = c.source!,
      src = doc.slides.flatMap((sl) => sl.items).find((o) => o.id === b.table),
      t = src?.table;
    if (!t?.rowIds || !t.colIds) return;
    const header = t.rowIds.indexOf(b.header ?? ""),
      rows = t.rowIds.flatMap((id, k) =>
        k !== header && (!b.rows || b.rows.includes(id)) ? [k] : [],
      );
    if (header >= 0) rows.unshift(header);
    if (!rows.length) return;
    setPanel(null);
    setPicker({ anchor: chartAnchor, table: src, editId: editingChart.id });
    setMapping({
      type: c.type,
      rows,
      cols: t.cols.map((_, k) => k),
      fixed: !!b.rows,
      initial: {
        header: header >= 0,
        x: t.colIds.indexOf(b.x),
        series: b.series.map((id) => t.colIds!.indexOf(id)),
        numeric: numericX(c),
      },
    });
  }
  function insertChart(
    type: ChartType,
    m?: Mapping,
    rows?: number[],
    fixed = false,
  ) {
    const srcId = picker?.table?.id,
      obj = item("chart");
    styleItem(obj, doc.design);
    st.change((d) => {
      const sl = d.slides[index],
        src = d.slides.flatMap((s) => s.items).find((o) => o.id === srcId);
      if (src?.table && m && rows) {
        obj.chart = bind(
          src,
          type,
          m.x,
          m.series,
          m.header ? rows[0] : undefined,
          fixed ? rows : undefined,
          type === "scatter" || m.numeric,
        );
        obj.chart.xScale =
          mapping && type === "line"
            ? m.numeric
              ? "numeric"
              : "category"
            : m.header && identifierHeading(obj.chart.data[0][0])
              ? "category"
              : "auto";
        if (picker?.editId) {
          const existing = d.slides
              .flatMap((sl) => sl.items)
              .find((i) => i.id === picker.editId),
            old = existing?.chart,
            b = old?.source;
          if (!old || !b || !existing || existing.locked) return;
          const prev = [b.x, ...b.series],
            now = obj.chart.source!,
            ids = [now.x, ...now.series];
          if (!m.header)
            obj.chart.data[0] = ids.map(
              (id) => old.data[0][prev.indexOf(id)] ?? "",
            );
          const colors =
            old.colors &&
            now.series.map((id) => old.colors![b.series.indexOf(id)] ?? "");
          Object.assign(old, obj.chart, {
            xLabel: b.x === now.x ? old.xLabel : undefined,
            yLabel:
              b.series.join() === now.series.join() ? old.yLabel : undefined,
            unitGroup: undefined,
            visibleSeries: undefined,
            labels: seriesLabels(old, now.series.map(id=>b.series.indexOf(id))),
            colors: colors?.every(Boolean) ? colors : undefined,
          });
          return;
        }
        const right = src.x + src.w + 16;
        obj.x = Math.max(
          0,
          Math.min(
            d.width - obj.w,
            right + obj.w <= d.width ? right : src.x - obj.w - 16,
          ),
        );
        obj.y = Math.max(0, Math.min(d.height - obj.h, src.y));
      } else {
        obj.chart = emptyChart(type);
        Object.assign(obj, placeItem(obj, sl, d));
      }
      sl.items.push(obj);
    });
    closePicker();
    setCell(null);
    st.selectIds([picker?.editId ?? obj.id]);
    if (picker?.editId) setPanel({ id: picker.editId });
    if (!srcId) {
      if(liveMode)openMeasurements(obj.id);
      else setPanel({ id: obj.id });
    }
  }
  function chooseChart(type: ChartType) {
    if (!picker?.table?.table) {
      insertChart(type);
      return;
    }
    const t = picker.table.table,
      range = picker.range;
    let rows = t.rows.map((_, i) => i),
      cols = t.cols.map((_, i) => i);
    const multi =
      range &&
      (range.axis ||
        (range.cells && range.cells.length > 1) ||
        (range.anchor &&
          (range.anchor[0] !== range.r || range.anchor[1] !== range.c)));
    if (multi && range) {
      rows = rows.filter((r) => cols.some((c) => inRange(range, r, c)));
      cols = cols.filter((c) => rows.some((r) => inRange(range, r, c)));
      if (rows.some((r) => cols.some((c) => !inRange(range, r, c)))) {
        closePicker();
        report(
          "Bitte einen rechteckigen Zellbereich, ganze Zeilen oder Spalten auswählen.",
        );
        return;
      }
    }
    if (cols.length < 2) {
      closePicker();
      report(
        "Das Diagramm braucht eine Spalte für X oder Kategorien und mindestens eine Messreihe.",
      );
      return;
    }
    const guess = suggest(t, rows, cols, type),
      fixed = !!multi && range?.axis !== "cols";
    if (guess.ambiguous)
      setMapping({ type, rows, cols, fixed, initial: guess.mapping });
    else insertChart(type, guess.mapping, rows, fixed);
  }
  async function detachStatistics(id:string){
    setContext(null);const check=importGuard();
    try{
      if(!(await ask("Auswertung entkoppeln?","Momentaufnahme erstellen",[],"Die aktuellen Werte bleiben als Momentaufnahme erhalten. Verdeckungen der Rohdaten bleiben geschützt.")))return;
      check();st.change(d=>{const target=d.slides[index],obj=stackItems(d,target).find(i=>i.id===id);
        if(!obj?.statisticsSource||obj.locked||liveMode&&hiddenDataSources(d,target,new Set(st.uncovered),step).has(id))return;
        Object.assign(obj,inheritedProtection(d,obj));delete obj.statisticsSource;});
    }catch(e){reportImport(e);}
  }
  async function detachChart(id:string){
    const obj=st.stack.find(i=>i.id===id);
    if(!obj?.chart?.source||obj.chart.sourceMissing||obj.locked)return;
    if(liveMode&&hiddenDataSources(doc,s,new Set(st.uncovered),step).has(id))return;
    const check=importGuard();
    try{
      if(!(await ask("Diagramm entkoppeln?","Momentaufnahme erstellen",[],
        "Die aktuellen Werte bleiben erhalten, aktualisieren sich aber nicht mehr. Verdeckungen der Quelle bleiben geschützt.")))return;
      check();patchChart(id,{source:undefined});setPanel(null);setContext(null);
    }catch(e){reportImport(e);}
  }
  function patchChart(id: string, patch: Partial<Chart>) {
    st.change((d) => {
      const items = d.slides.flatMap((s) => s.items),
        obj = items.find((i) => i.id === id);
      if (!obj?.chart || obj.locked) return;
      const c = obj.chart,
        b = c.source,
        source = b && items.find((i) => i.id === b.table),
        t = source?.table;
      if (patch.data && (c.sourceMissing || (b&&!source) || source?.locked || source?.statisticsSource)) return;
      if(b&&Object.hasOwn(patch,"source")&&patch.source===undefined){
        if(c.sourceMissing||(liveMode&&hiddenDataSources(d,d.slides[index],new Set(st.uncovered),step).has(id)))return;
        Object.assign(obj,inheritedProtection(d,obj));
      }
      if (patch.data && b && t?.rowIds && t.colIds) {
        const ids = [b.x, ...b.series],
          rs = t.rowIds.filter(
            (r) => r !== b.header && (!b.rows || b.rows.includes(r)),
          );
        if (!b.header) c.data[0] = [...patch.data[0]];
        patch.data.forEach((row, y) => {
          const r = t.rowIds!.indexOf(y === 0 ? (b.header ?? "") : rs[y - 1]);
          if (r >= 0)
            row.forEach((v, k) => {
              const x = t.colIds!.indexOf(ids[k]);
              if (x >= 0) t.cells[r][x].text = v;
            });
        });
      } else Object.assign(c, patch);
    });
  }
  const tableControls: TableControls = {
    diagram: (table, anchor) => {
      setMapping(null);
      setPicker({ table, anchor, range: activeCell });
    },
    live: liveMode,
    cell: activeCell,
    clear: () => {
      setCell(null);
      st.clear();
    },
    select: (id, r, c, range) => {
      if (!selected.includes(id)) st.select(id);
      setCell({ ...range, id, r, c });
    },
    save: (id, table) =>
      st.editElements((items) => {
        const target = items.find((i) => i.id === id);
        if (target && !target.locked) target.table = table;
      }),
    report,
  };
  async function addTable(custom = false) {
    const a = custom
      ? await ask("Tabelle einfügen", "Einfügen", [
          { name: "rows", label: "Zeilen", initial: "3" },
          { name: "cols", label: "Spalten", initial: "3" },
        ])
      : { rows: "3", cols: "3" };
    if (!a) return;
    try {
      const t = item("table", {
        table: makeTable(Number(a.rows), Number(a.cols)),
      });
      styleItem(t, doc.design);
      st.editSlide((sl) => sl.items.push(placeItem(t, sl, doc)));
      st.selectIds([t.id]);
      setCell({ id: t.id, r: 0, c: 0 });
    } catch (e) {
      report(e);
    }
  }
  const stills = React.useMemo(
    () => new Map<string, import("./camera/DocumentCamera").FrozenView>(),
    [st.session.current, doc.id],
  );
  const collection = useCollection(report);
  async function insertPicture(
    pic: Picture,
    pos = { x: doc.width * 0.16, y: doc.height * 0.2 },
  ) {
    try {
      const check = importGuard();
      const src = await pictureSource(collection, pic.id);
      check();
      const asset =
          Object.keys(doc.media).find((k) => doc.media[k] === src) ?? uid(),
        k = Math.min(1, (doc.width * 0.7) / pic.w, (doc.height * 0.7) / pic.h);
      const img = item("image", { asset, ...pos, w: pic.w * k, h: pic.h * k });
      st.change((d) => {
        const target = d.slides.find((sl) => sl.id === s.id);
        if (!target || d.id !== doc.id)
          throw Error("Zielfolie nicht mehr geöffnet.");
        d.media[asset] = src;
        target.items.push(img);
      });
      st.selectIds([img.id]);
      await collection.update("use", { id: pic.id });
    } catch (e) {
      reportImport(e,"Bild aus der Sammlung konnte nicht geöffnet werden.");
    }
  }
  function frozenSelection(id:string){
    const still=stills.get(id);
    if(!still)throw Error("Bitte die Dokumentenkamera zuerst einfrieren.");
    const canvas=document.createElement("canvas");
    renderCrop(canvas,still.frame,still.zoom,still.angle,still.x,still.y);
    return canvas;
  }
  async function compareCamera(id:string){
    const ticket=st.session.current,slideId=s.id;
    let canvas:HTMLCanvasElement|undefined;
    try{
      const source=st.stack.find(obj=>obj.id===id&&obj.kind==="camera");
      if(!source||source.hidden||(liveMode&&(concealed(source,new Set(st.uncovered))||!shownAt(source,step))))return;
      canvas=frozenSelection(id);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas!.toBlob(b=>b?resolve(b):reject(Error("Standbild nicht verfügbar.")),"image/png"));
      const current=activeView.current;
      if(ticket!==st.session.current||current.docId!==doc.id||current.slideId!==slideId||!current.stack.some(obj=>obj.id===id&&!obj.hidden&&(!current.live||(!concealed(obj,new Set(current.uncovered))&&shownAt(obj,current.step)))))return;
      openResults([new File([blob],"Standbild.png",{type:"image/png"})]);
    }catch(error){report(error);}finally{if(canvas){canvas.width=0;canvas.height=0;}}
  }
  const imageAction=useRef(0);
  useLayoutEffect(()=>{imageAction.current++;},[doc.id,s.id,st.session.current,step]);
  function currentImage(source:Item,check:()=>void){
    check();
    const current=activeView.current;
    const candidate=current.stack.find(obj=>obj.id===source.id);
    // Reject a modified/removed/covered source, rather than reopening an old view.
    if(!candidate||JSON.stringify(candidate)!==JSON.stringify(source)||candidate.hidden||
      (current.live&&(concealed(candidate,new Set(current.uncovered))||!shownAt(candidate,current.step))))
      throw new DOMException("Bildansicht beendet.","AbortError");
  }
  async function clipSelected(original=false){
    if(!it||it.hidden||(liveMode&&(concealed(it,new Set(st.uncovered))||!shownAt(it,step))))return;
    if(original&&(liveMode||it.kind!=="image"||!it.asset))return;
    const source=structuredClone(it),check=importGuard(),ticket=++imageAction.current;
    setContext(null);
    try{
      if(original&&!(await ask("Originalbild öffnen?","Original anzeigen",[],
        "Auch bisher abgeschnittene Bildbereiche werden sichtbar. Nur in der Vorbereitung verwenden.")))return;
      currentImage(source,check);
      const src=source.kind==="image"&&source.asset
        ? (original?doc.media[source.asset]:await visibleImageData(source,doc.media[source.asset]))
        :source.kind==="camera"?(()=>{const canvas=frozenSelection(source.id);try{return canvas.toDataURL("image/png");}finally{canvas.width=0;canvas.height=0;}})():undefined;
      if(!src)throw Error("Bitte zuerst ein Bild wählen oder die Dokumentenkamera einfrieren.");
      currentImage(source,check);
      if(ticket===imageAction.current)setClipSource(src);
    }catch(error){reportImport(error,"Sichtbarer Bildbereich nicht verfügbar. Bitte Bild prüfen oder Dokumentenkamera einfrieren.");}
  }
  const compareImages=st.stack.filter(obj=>selected.includes(obj.id)&&obj.kind==="image"&&obj.asset&&!obj.hidden&&(!liveMode||(!concealed(obj,new Set(st.uncovered))&&shownAt(obj,step))));
  async function compareSelected(){
    if(compareImages.length!==2)return;
    const [first,second]=compareImages.map(obj=>structuredClone(obj));
    const check=importGuard(),ticket=++imageAction.current;
    setContext(null);
    try{
      const data=await Promise.all([first,second].map(obj=>visibleImageData(obj,doc.media[obj.asset!])));
      [first,second].forEach(obj=>currentImage(obj,check));
      if(ticket===imageAction.current)setCompareSources([data[0],data[1]]);
    }catch(error){reportImport(error,"Sichtbare Bildbereiche konnten nicht verglichen werden.");}
  }
  async function insertQR(){
    const api=window.folioDesktop;
    if(!api?.generateQR)return;
    const check=importGuard(),slideId=s.id,docId=doc.id;
    try{
      const answer=await ask("QR-Code für eine Webadresse","Einfügen",[{name:"url",label:"Vollständige Webadresse (http/https)",initial:""}],"Der QR-Code wird auf dem Mac erzeugt und zurückgelesen. Es wird keine Website aufgerufen. Wer den Code scannt, erhält die eingegebene Adresse.");
      if(!answer)return;
      const bytes=await api.generateQR(answer.url.trim());
      const src=await dataUrl(new Blob([bytes],{type:"image/png"}));
      check();
      const size=Math.round(Math.min(doc.width,doc.height)*.42),asset=uid(),obj=item("image",{asset,w:size,h:size,fit:"contain"});
      st.change(d=>{const target=d.slides.find(sl=>sl.id===slideId);if(d.id!==docId||!target)throw Error("Zielfolie nicht mehr verfügbar.");d.media[asset]=src;target.items.push(placeItem(obj,target,d));});
      st.selectIds([obj.id]);
    }catch(e){reportImport(e);}
  }
  async function insertTeachingWidget(preset?:string){
    const api=window.folioDesktop?.apps;
    if(!api?.builtin)return;
    const check=importGuard(),slideId=s.id,docId=doc.id;
    let token:string|undefined;
    try{
      const names:Record<string,string>={stoppuhr:"Stoppuhr",arbeitsphasen:"Arbeitsphasen",sozialform:"Sozialform",gruppen:"Namens- und Gruppenauswahl"};
      const fields:Field[]=preset?[]:[{name:"widget",label:"Werkzeug",initial:"stoppuhr",options:Object.entries(names).map(([value,label])=>({value,label}))}];
      if(liveMode)fields.push({name:"scope",label:"Einfügen",initial:"temporary-slide",options:widgetScopes});
      const selection:Record<string,string>|null=fields.length?await ask(preset?names[preset]:"Unterrichtswerkzeuge","Einfügen",fields,"Werkzeuge laufen lokal. Eingaben in den Werkzeugen werden nicht im Projekt gespeichert."):{};
      if(!selection)return;
      const answer={widget:preset??selection.widget,scope:selection.scope??"slide"};
      if(!Object.hasOwn(names,answer.widget))return;
      check();
      const result=await api.builtin(answer.widget);
      if(!result)return;
      token=result.token;
      const entry=answer.widget+".html";
      if(!result.pages.includes(entry))throw Error("Werkzeug konnte nicht geladen werden.");
      check();
      await api.embed([{token,entry}]);
      check();
      const viewport={w:480,h:answer.widget==="gruppen"?430:answer.widget==="arbeitsphasen"?360:240};
      const width=Math.min(doc.width*.60,doc.height*.72*viewport.w/viewport.h);
      const obj=item("app",{app:{id:uid(),rev:result.rev,entry,name:names[answer.widget]},w:width,h:width*viewport.h/viewport.w,proportional:true,appViewport:viewport,...widgetScope(answer.scope)});
      if(supportsPreparedPhases(obj.app)&&!liveMode)obj.phasePlan=defaultPhasePlan();
      st.change(d=>{const target=d.slides.find(sl=>sl.id===slideId);if(d.id!==docId||!target)throw Error("Zielfolie nicht mehr verfügbar.");target.items.push(placeItem(obj,target,d));});
      st.selectIds([obj.id]);
    }catch(e){reportImport(e);}finally{if(token)await api.cancel(token).catch(()=>{});}
  }
  function currentResult(ids:string[]=[]){
    return visibleResult(doc,s,ids,new Set(liveMode?st.uncovered:[]),liveMode?step:undefined);
  }
  function remember(ids:string[]){
    const frozen=currentResult(ids);
    setContext(null);
    if(ids.length&&!frozen.items.length){report("Die Auswahl enthält keine sichtbaren Ergebnisse.");return;}
    st.editSlide(sl=>{sl.states=[...sl.states??[],frozen]});
    showSaved(frozen.name);setMenu("");if(liveMode)setTools(false);
  }
  function compare(){
    setContext(null);setMenu("");showSaved("");compareResults(true);
  }
  async function saveMethod(ids:string[]){
    setContext(null);
    const structure=templateItems(doc,s,ids,"style").length>0;
    if(!structure&&!templateItems(doc,s,ids,"full").length) {
      report("Bitte zuerst eine Methode oder ihren Bereich auswählen.");
      return;
    }
    const answer=await ask("Methodenvorlage speichern","Speichern",[
      {name:"name",label:"Vorlagenname",initial:it?.workshop?.title||s.name},
      {name:"mode",label:"Umfang",initial:structure?"style":"full",options:[
        ...(structure?[{value:"style",label:"Gestaltung und Struktur"}]:[]),
        {value:"full",label:"Vollständig mit Inhalten"}
      ]}
    ],!structure?"Dieser Bereich enthält keine leere Methodenstruktur. Die Vorlage übernimmt alle Inhalte, auch verdeckte Lösungen.":(ids.length?"Ausgewählter Methodenbereich":"Methoden dieser Folie")+" · Die Struktur behält Leitfragen, Achsen, Ereignisse, Kategorien, Matrixüberschriften und Legenden. Im Wirkungsgefüge bleiben Grundbegriffe und festgesetzte sichtbare Beschriftungen erhalten. Für Materialien und Antworten „Vollständig“ wählen.");
    if(!answer)return;
    try{
      const saved=methodTemplate(doc,s,ids,answer.name,answer.mode==="full"?"full":"style");
      st.update(w=>({...w,entries:[...w.entries,{doc:saved,touched:Date.now(),folder:"",favorite:false}]}));
      setTemplates("methods");
    }catch(error){report(error)}
  }
  function useMethod(snapshot:Doc,onSlide=false){
    try{
      st.change(d=>applyMethod(d,snapshot,index,onSlide),undefined,!onSlide);
      if(!onSlide)navigate(index+1);
      st.clear();setTemplates(false);setLibrary(false);compareResults(false);if(liveMode)setTools(false);
    }catch(error){reportImport(error,"Die Vorlage konnte nicht eingefügt werden.")}
  }
  function insertMethod(method:Method,newSlide:boolean){
    try{
      const objects=method.create(doc);
      if(newSlide)st.newSlide(false,objects);else st.change(d=>{
        const target=d.slides.find(sl=>sl.id===s.id);if(d.id!==doc.id||!target)throw Error("Zielfolie nicht mehr verfügbar.");
        target.items.push(...objects);
      });
      st.clear();if(liveMode)setTools(false);
    }catch(error){reportImport(error,"Methode konnte nicht eingefügt werden.");}
  }
  async function insertBoardTemplate(){
    const check=importGuard(),slideId=s.id,docId=doc.id;
    try{
      const answer=await ask("Tafelbausteine","Weiter",[{name:"kind",label:"Baustein",initial:"coordinates",options:[
        {value:"coordinates",label:"Koordinatensystem"},{value:"timeline",label:"Zeitstrahl"},
      ]}]);
      if(!answer)return;
      let objects:Item[];
      if(answer.kind==="coordinates"){
        const v=await ask("Koordinatensystem","Einfügen",[
          {name:"xmin",label:"X von",initial:"0"},{name:"xmax",label:"X bis",initial:"10"},
          {name:"ymin",label:"Y von",initial:"0"},{name:"ymax",label:"Y bis",initial:"10"},
          {name:"ticks",label:"Abschnitte je Achse",initial:"5"},{name:"x",label:"X-Achse / Einheit",initial:"x",optional:true},
          {name:"y",label:"Y-Achse / Einheit",initial:"y",optional:true},
        ]);if(!v)return;
        const num=(key:string)=>v[key].trim()?Number(v[key].replace(",",".")):NaN;
        objects=coordinateBoard(doc,{xmin:num("xmin"),xmax:num("xmax"),ymin:num("ymin"),ymax:num("ymax"),ticks:num("ticks"),xLabel:v.x,yLabel:v.y});
      }else if(answer.kind==="timeline"){
        const v=await ask("Zeitstrahl","Einfügen",[
          {name:"start",label:"Beginn",initial:"1900"},{name:"end",label:"Ende",initial:"2000"},
          {name:"ticks",label:"Abschnitte",initial:"5"},{name:"label",label:"Achsenbeschriftung",initial:"Jahr",optional:true},
        ]);if(!v)return;
        const num=(key:string)=>v[key].trim()?Number(v[key].replace(",",".")):NaN;
        objects=timeBoard(doc,num("start"),num("end"),num("ticks"),v.label);
      }else return;
      check();
      st.change(d=>{
        const target=d.slides.find(sl=>sl.id===slideId);if(d.id!==docId||!target)throw Error("Zielfolie nicht mehr verfügbar.");
        target.items.push(...objects);
      });
      st.selectIds(objects.map(obj=>obj.id));
    }catch(e){reportImport(e);}
  }
  const mediaInput = useRef<HTMLInputElement>(null);
  const mysteryInput = useRef<HTMLInputElement>(null);
  const worksheetInput = useRef<HTMLInputElement>(null);
  const materialInput=useRef<HTMLInputElement>(null);
  async function insertMaterialFiles(files:File[]){
    if(!files.length)return;
    if(files.length===1){
      const file=files[0];
      if(file.type==="application/pdf"||/\.pdf$/i.test(file.name)){await importPDF(file);return;}
      if(/\.(docx|pptx)$/i.test(file.name)){await importWorksheet(file);return;}
      if(/\.goodnotes$/i.test(file.name)){report("Goodnotes bitte als PDF exportieren. Ganze Ordner können als PDF-ZIP eingefügt werden.");return;}
    }
    await dropFiles(files.map(file=>({file})),{x:doc.width*.16,y:doc.height*.2});
  }
  const insert_results=(<>      <button className="tool" title="Schülerergebnisse zeigen" onClick={()=>openResults()}>
        <FileText/><span>Zeigen / vergleichen</span>
      </button>
</>);
  const insert_board=(<>      <button className="tool" title="Tafelbausteine einfügen" onClick={()=>void insertBoardTemplate()}><Shapes/><span>Tafelbausteine</span></button>
</>);
  const insert_qr=(<>      {window.folioDesktop?.generateQR&&<button className="tool" title="QR-Code einfügen" onClick={()=>void insertQR()}><span aria-hidden="true" style={{fontWeight:700,fontSize:13}}>QR</span><span>QR-Code</span></button>}
</>);
  const insert_text=(<>      <button
        className="tool"
        title="Text hinzufügen"
        onClick={() => add("text")}
      >
        <Type />
        <span>Text</span>
      </button>
</>);
  const insert_shape=(<>      <div className="popup-host">
        <button
          className="tool"
          title="Form hinzufügen"
          onClick={(e) => pop("shapes", e.currentTarget)}
        >
          <Shapes />
          <span>Form</span>
        </button>
        {menu === "shapes" && menuAnchor.current && (
          <Floating
            anchor={menuAnchor.current}
            close={() => setMenu("")}
            className="popup shape-popup"
            label="Form auswählen"
          >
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
          </Floating>
        )}
      </div>
</>);
  const insert_image=(<>      <button
        className="tool"
        title="Bild importieren"
        onClick={() => images.current?.click()}
      >
        <ImageIcon />
        <span>Bild</span>
      </button>
</>);
  const insert_shelf=(<>      {!pilotMode() && (
        <PictureShelf
          doc={doc}
          store={collection}
          insert={(i) => void insertPicture(i)}
          report={e=>reportImport(e,"Bildersammlung konnte nicht aktualisiert werden.")}
        />
      )}
</>);
  const insert_timer=(<>      <button
        className="tool"
        title="Countdown hinzufügen"
        onClick={() => add("timer")}
      >
        <Timer />
        <span>Timer</span>
      </button>
</>);
  const insert_draw=(<>      <button
        className="tool"
        title="Tafelwerkzeuge öffnen"
        aria-pressed={palette}
        onClick={toggleBoard}
      >
        <Pencil />
        <span>Zeichnen</span>
      </button>
</>);
  const insert_table=(<>      <button
        className="tool"
        title="Tabelle hinzufügen"
        aria-description="Standardtabelle mit drei Zeilen und Spalten. Rechtsklick für andere Startmaße."
        onContextMenu={(e) => {
          e.preventDefault();
          void addTable(true);
        }}
        onClick={() => void addTable()}
      >
        <Table2 />
        <span>Tabelle</span>
      </button>
</>);
  const insert_chart=(<>      <button
        className="tool"
        title="Diagramm hinzufügen"
        onClick={(e) => {
          setMapping(null);
          setPicker({ anchor: e.currentTarget });
        }}
      >
        <ChartLine />
        <span>Diagramm</span>
      </button>
</>);
  const insert_media=(<>      {window.folioDesktop?.apps && (
        <>
          <button
            className="tool"
            title="Audio oder Video importieren"
            onClick={() => mediaInput.current?.click()}
          >
            <Monitor />
            <span>Medien</span>
          </button>
          <input
            hidden
            ref={mediaInput}
            type="file"
            aria-label="Mediendateien"
            multiple
            accept={mediaAccept}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [], (file) => ({
                file,
              }));
              e.target.value = "";
              if (files.length)
                void dropFiles(files, {
                  x: doc.width * 0.16,
                  y: doc.height * 0.2,
                });
            }}
          />
        </>
      )}
</>);
  const insert_camera=(<>      {!pilotMode() && (
        <button
          className="tool"
          title="Dokumentenkamera hinzufügen"
          onClick={() => add("camera")}
        >
          <Camera />
          <span>Kamera</span>
        </button>
      )}

</>);
  const insert_app=(<>      {window.folioDesktop?.apps && (
        <button
          className="tool"
          title="Anwendung einfügen"
          onClick={() => setApplications("insert")}
        >
          <Square />
          <span>Anwendung</span>
        </button>
      )}
</>);
  const insert_mystery=(<>      <button
        className="tool"
        title="MysteryBoard importieren"
        onClick={() => mysteryInput.current?.click()}
      >
        <FileText />
        <span>Mystery</span>
      </button>
      <input hidden ref={mysteryInput} type="file" aria-label="MysteryBoard-Datei"
        accept=".mysteryboard,.png,image/png"
        onChange={e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(file)void dropFiles([{file}],{x:doc.width*.16,y:doc.height*.2});
        }}/>
</>);
  const insert_worksheet=(<>      <button className="tool" title="Arbeitsblatt zerlegen" onClick={()=>worksheetInput.current?.click()}>
        <FileText />
        <span>Bausteine</span>
      </button>
      <input hidden ref={worksheetInput} type="file" aria-label="Arbeitsblatt-Datei" accept={imageAccept+",.pdf,application/pdf,.docx,.pptx,.zip,.goodnotes"}
        onChange={e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(file)void importWorksheet(file);
        }}/>
</>);
  const insert_pdf=(<>      <button
        className="tool"
        title="PDF importieren"
        onClick={() => pdfFile.current?.click()}
      >
        <FileText />
        <span>PDF</span>
      </button>
</>);
  // Both modes use exactly the same controls and terminology. In the
  // editor the selected object's properties take priority over rare inserts.
  const compactInsert=!liveMode&&!!it;
  const moreInsert=(
    <>
      <details className="live-tool-group" data-insert-group="materials">
        <summary>Materialien</summary>
        <div className="insert-tools">
          <button type="button" className="tool" title="Datei einfügen" onClick={()=>materialInput.current?.click()}><FilePlus2/><span>Datei einfügen</span></button>
          {!liveMode&&insert_results}
          {insert_worksheet}{insert_shelf}
        </div>
        <details className="material-formats" data-insert-group="formats">
          <summary>PDF und MysteryBoard</summary>
          <div className="insert-tools">{insert_pdf}{insert_mystery}</div>
        </details>
      </details>
      <details className="live-tool-group" data-insert-group="board"><summary>Tafelbausteine</summary><div className="insert-tools">{insert_board}{!liveMode&&insert_draw}</div></details>
      {(!pilotMode()||window.folioDesktop?.apps)&&<details className="live-tool-group" data-insert-group="media"><summary>Kamera und Medien</summary><div className="insert-tools">{insert_camera}{insert_media}</div></details>}
      {window.folioDesktop?.apps?.builtin&&<details className="live-tool-group" data-insert-group="class"><summary>Klassenorganisation</summary><div className="insert-tools"><button className="tool" title="Sozialform einfügen" onClick={()=>void insertTeachingWidget("sozialform")}><Type/><span>Sozialform</span></button><button className="tool" title="Namens- und Gruppenauswahl einfügen" onClick={()=>void insertTeachingWidget("gruppen")}><Shapes/><span>Gruppen</span></button></div></details>}
      {(window.folioDesktop?.apps||window.folioDesktop?.generateQR)&&<div className="insert-tools">{insert_app}{insert_qr}</div>}
    </>
  );
  const methodKoffer=(<details className="live-tool-group method-koffer" data-insert-group="methods">
    <summary><BriefcaseBusiness aria-hidden/><span>Methodenkoffer</span></summary>
    <div className="method-choices">
      {methods.map(method=><div key={method.id} className="method-row" data-method={method.id}>
        <button type="button" className="method-choice" title={method.name+" einfügen"} onClick={()=>insertMethod(method,false)}>
          <method.icon aria-hidden/><span>{method.name.replace("Nachhaltigkeits","Nachhaltigkeits\u00ad").replace("Argumentations","Argumentations\u00ad").replace("Entscheidungs","Entscheidungs\u00ad")}</span>
        </button>
        <button type="button" title={method.name+" auf neuer Folie einfügen"} aria-label={method.name+" auf neuer Folie einfügen"} onClick={()=>insertMethod(method,true)}><FilePlus2/></button>
      </div>)}
      {!pilotMode()&&<>
        <button className="result-control" onClick={()=>setTemplates("methods")}>Eigene Methoden</button>
        <button className="result-control" onClick={()=>remember([])}>Zwischenstand festhalten</button>
        {!!s.states?.length&&<button className="result-control" onClick={compare}>Stände vergleichen</button>}
        <button className="result-control" onClick={()=>void saveMethod([])}>Als Vorlage speichern</button>
      </>}
    </div>
  </details>);
  const toolBar=(
    <div className={"live-tool-groups unified-insert"+(compactInsert?" compact-insert":"")} role="toolbar" aria-label="Element einfügen">
      <div className="insert-tools live-primary-tools">
        {insert_text}{insert_shape}{insert_image}{insert_table}{insert_chart}
        <div className="time-split">
          {insert_timer}
          {window.folioDesktop?.apps?.builtin&&<button type="button" className="time-more" title="Weitere Zeitwerkzeuge" aria-label="Weitere Zeitwerkzeuge" onClick={e=>pop("time-tools",e.currentTarget)}><ChevronRight/></button>}
          {menu==="time-tools"&&menuAnchor.current&&<Floating anchor={menuAnchor.current} close={()=>setMenu("")} label="Zeitwerkzeuge" className="popup">
            <button onClick={()=>{setMenu("");void insertTeachingWidget("stoppuhr");}}>Stoppuhr</button>
            <button onClick={()=>add("wallClock")} title="Aktuelle Uhrzeit in Berlin">Uhrzeit</button>
            <button onClick={()=>{setMenu("");void insertTeachingWidget("arbeitsphasen");}}>Arbeitsphasen</button>
          </Floating>}
        </div>
      </div>
      {methodKoffer}
      {compactInsert?<details key={it.id} className="editor-extra-insert" data-insert-group="extra"><summary>Weitere Werkzeuge</summary><div className="editor-extra-content">{moreInsert}</div></details>:moreInsert}
    </div>
  );
  return (
    <PersonalColors.Provider value={collection.data.colors}>
      <BoardKeyboard live={liveMode}/>
      <Palette
        store={collection}
        design={doc.design?.palette}
        report={report}
      />
      {picker &&
        (mapping && picker.table?.table ? (
          <MapColumns
            anchor={picker.anchor}
            t={picker.table.table}
            rows={mapping.rows}
            cols={mapping.cols}
            type={mapping.type}
            initial={mapping.initial}
            editing={!!picker.editId}
            done={(m) =>
              insertChart(mapping.type, m, mapping.rows, mapping.fixed)
            }
            close={closePicker}
          />
        ) : (
          <ChartPicker
            anchor={picker.anchor}
            close={closePicker}
            choose={chooseChart}
          />
        ))}
      {editingChart?.chart && chartAnchor && (
        <ChartPanel
          key={editingChart.id}
          anchor={chartAnchor}
          c={editingChart.chart}
          width={editingChart.w}
          textColor={editingChart.color}
          remap={remapSource}
          sourceLocked={doc.slides.some((sl) =>
            sl.items.some(
              (i) => i.id === editingChart.chart?.source?.table && (i.locked||!!i.statisticsSource),
            ),
          )}
          field={panel?.field}
          palette={doc.design?.palette}
          update={(p) => patchChart(editingChart.id, p)}
          detach={()=>void detachChart(editingChart.id)}
          close={() => setPanel(null)}
          report={report}
        />
      )}
      <div
        className={"studio " + (liveMode ? "live" : "editor") + (liveMode&&largeBoard?" board-large":"")}
        data-mode={liveMode ? "live" : "editor"}
      >
        {!liveMode && (
          <header className="appbar">
            {webTrial()?<b className="trial-label">Nur Sitzung</b>:<Brand />}
            <i className="divider" />
            <button className="breadcrumb" onClick={() => setLibrary(true)}>
              <FolderOpen />
              Materialbibliothek
            </button>
            {external && (
              <button
                className="sync-notice"
                onClick={async () => {
                  if(unavailable){
                    try{setExternal(!!await window.folioDesktop?.changed());setUnavailable(false)}
                    catch{report("Der Bibliotheksordner ist noch nicht erreichbar. Laufwerk oder Download prüfen.")}
                    return;
                  }
                  if (await st.flush()) window.location.reload();
                }}
              >
                {unavailable?"Bibliothek offline · Erneut prüfen":"Dateiänderungen laden"}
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
              {finderLibrary&&st.saved.includes("fehl")&&<button onClick={saveRescue}>Kopie sichern</button>}
              {webTrial() ? <TrialSave save={()=>void exportProject(doc).catch(reportExport)}/> : st.saved.includes("fehl") ? (
                <button
                  className="save-status error"
                  onClick={() => void st.flush()}
                >
                  {st.saved}
                </button>
              ) : (
                <span
                  className="save-mark"
                  title={finderLibrary && st.saved === "Lokal gespeichert"
                    ? "Lokal gespeichert. Bei synchronisierten Ordnern den Übertragungsstand im Finder prüfen."
                    : st.saved}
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
                <IconButton
                  title="Mehr"
                  onClick={(e) => pop("more", e.currentTarget)}
                >
                  <MoreHorizontal />
                </IconButton>
                {menu === "more" && menuAnchor.current && (
                  <Floating
                    anchor={menuAnchor.current}
                    close={() => setMenu("")}
                    className="popup main-menu"
                    label="Weitere Befehle"
                  >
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
                  </Floating>
                )}
              </div>
            </div>
          </header>
        )}
        <div className="workrow">
          <main className="workspace">
            <div
              ref={canvasRegion}
              className={"canvas-region"+(liveMode&&liveZoom>1?" zoomed-board":"")}
              onDragOver={(e) => {
                if (
                  e.dataTransfer.types.includes("Files") ||
                  e.dataTransfer.types.includes(pictureDrop)
                ) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const el = e.currentTarget.querySelector(
                  ".paper .slide-surface",
                );
                if (!el) return;
                const r = el.getBoundingClientRect(),
                  pos = slidePoint(
                    e.clientX,
                    e.clientY,
                    r,
                    doc.width,
                    doc.height,
                  );
                if (
                  pos.x < 0 ||
                  pos.y < 0 ||
                  pos.x > doc.width ||
                  pos.y > doc.height
                )
                  return;
                const pid = e.dataTransfer.getData(pictureDrop);
                if (pid) {
                  const i = collection.data.images.find((i) => i.id === pid);
                  if (i) void insertPicture(i, pos);
                  return;
                }
                const data = Array.from(e.dataTransfer.items).filter(
                  (i) => i.kind === "file",
                );
                const files = data.length
                  ? data.flatMap((i) => {
                      const file = i.getAsFile();
                      return file
                        ? [
                            {
                              file,
                              directory: i.webkitGetAsEntry?.()?.isDirectory,
                            },
                          ]
                        : [];
                    })
                  : Array.from(e.dataTransfer.files, (file) => ({ file }));
                if (files.length) void dropFiles(files, pos);
              }}
            >
              <div className="canvas-measure" ref={area}>
                <div
                  className="paper"
                  tabIndex={-1}
                  style={{
                    width: doc.width * scale,
                    height: doc.height * scale,
                  }}
                >
                  <div
                    className="scale-layer"
                    style={
                      {
                        transform: `scale(${scale})`,
                        "--screen-pixel": 1 / scale + "px",
                      } as React.CSSProperties
                    }
                  >
                    <SlideSurface
                      doc={doc}
                      slide={s}
                      contextControls={!blackout && !maxApp && boardTool === "select" ? edit : undefined}
                      edit={!liveMode || liveObjects ? edit : undefined}
                      quickControls={liveObjects}
                      screenScale={scale}
                      step={liveMode ? step : undefined}
                      boardInput={
                        boardTool === "select"
                          ? undefined
                          : {
                              tool: boardTool,
                              color: inkColor,
                              width: (inkKind === "marker"
                                ? [10, 20, 36]
                                : [2, 5, 10])[weight - 1],
                              commit: (stroke, removed) =>
                                st.applyInk(s.id, stroke, removed),
                            }
                      }
                      onLink={
                        liveMode && !tools && !blackout && !palette && !maxApp
                          ? (id) => {
                              const target = doc.slides.findIndex(
                                (sl) => sl.id === id,
                              );
                              if (target >= 0) go(target);
                            }
                          : undefined
                      }
                      onChartEdit={(id, field) => liveMode&&!field?openMeasurements(id):setPanel({id,field})}
                      extendRelationNode={!liveMode||liveObjects?addRelationCard:undefined}
                      connectRelationNodes={!liveMode||liveObjects?connectDirect:undefined}
                      valueControls={(!liveMode||liveObjects)&&boardTool==="select"&&!blackout&&!maxApp?{screenScale:scale,large:liveMode&&largeBoard,active:activeValues,select:(board,group)=>setActiveValues(old=>!group||old?.board===board&&old.group===group?undefined:{board,group}),commit:updateValues}:undefined}
                      tableControls={tableControls}
                      uncovered={liveMode ? st.uncovered : undefined}
                      uncover={
                        liveMode && !palette && !blackout && !maxApp
                          ? st.uncover
                          : undefined
                      }
                      editorMarks={!liveMode || tools}
                      opacityPreview={opacityPreview}
                      shapeEditing={{
                        selected: it?.kind === "shape",
                        id: editing,
                        seed: labelSeed.current,
                        select: (id) => st.select(id),
                        start: (id) => {
                          labelSeed.current = false;
                          st.select(id);
                          st.setEditing(id);
                        },
                        input: st.editText,
                        finish: () => st.setEditing(null),
                      }}
                      camera={
                        pilotMode()
                          ? undefined
                          : {
                              session: st.session.current,
                              stills,
                              adopt: (source, data, view, aspect) => {
                                const asset = uid(),
                                  image = item("image", {
                                    asset,
                                    x:
                                      source.x +
                                      (source.w -
                                        (aspect
                                          ? Math.min(
                                              source.w,
                                              source.h * aspect,
                                            )
                                          : source.w)) /
                                        2,
                                    y:
                                      source.y +
                                      (source.h -
                                        (aspect
                                          ? Math.min(
                                              source.h,
                                              source.w / aspect,
                                            )
                                          : source.h)) /
                                        2,
                                    w: aspect
                                      ? Math.min(source.w, source.h * aspect)
                                      : source.w,
                                    h: aspect
                                      ? Math.min(source.h, source.w / aspect)
                                      : source.h,
                                    ...(view ? { cropRect: view } : {}),
                                    rotation: source.rotation,
                                    fit: "contain",
                                  });
                                st.change((d) => {
                                  const target = d.slides.find(
                                    (sl) => sl.id === s.id,
                                  );
                                  if (!target) return;
                                  d.media[asset] = data;
                                  target.items.push(image);
                                });
                                if (liveMode) setTools(true);
                                st.selectIds([image.id]);
                              },
                            }
                      }
                      clocks={clocks}
                      applications={{
                        session: st.session.current,
                        blanked: liveMode && blackout,
                        generation,
                        max: maxApp,
                        tools: !liveMode || tools,
                      }}
                      operate={st.timer}
                    />
                  </div>
                  {liveMode&&panning&&liveZoom>1&&<div className="pan-shield" aria-label="Ansicht verschieben"
                    onPointerDown={e=>{
                      const region=canvasRegion.current;
                      if(!region||e.button!==0||panDrag.current||!e.isPrimary)return;
                      e.preventDefault();e.stopPropagation();
                      panDrag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:region.scrollLeft,top:region.scrollTop};
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={e=>{
                      const g=panDrag.current,region=canvasRegion.current;
                      if(!g||g.id!==e.pointerId||!region)return;
                      region.scrollLeft=g.left+g.x-e.clientX;region.scrollTop=g.top+g.y-e.clientY;
                    }}
                    onPointerUp={e=>{if(panDrag.current?.id===e.pointerId)panDrag.current=null;}}
                    onPointerCancel={e=>{if(panDrag.current?.id===e.pointerId)panDrag.current=null;}}
                    onLostPointerCapture={e=>{if(panDrag.current?.id===e.pointerId)panDrag.current=null;}}/>}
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
          {liveMode&&tools&&(
            <aside className="live-insert-panel" aria-label="Einfügen">
              <div className="panel-title"><span>Einfügen</span><IconButton title="Einfügepalette schließen" onClick={reveal}><PanelRightClose/></IconButton></div>
              {toolBar}
            </aside>
          )}
          {showProps && (
            <Inspector
              editChart={() => it?.chart && setPanel({ id: it.id })}
              design={doc.design}
              slides={doc.slides}
              setDesign={
                !live
                  ? (patch) =>
                      st.change((d) => {
                        d.design = { ...d.design, ...patch };
                      })
                  : undefined
              }
              transferDesign={() => st.change(applyDesign)}
              s={s}
              it={it}
              previewOpacity={setOpacityPreview}
              count={selected.length}
              coverSelection={st.stack.filter(obj => selected.includes(obj.id))}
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
              cell={activeCell}
              appControls={
                it?.kind === "video" ? (
                  <button
                    onClick={() => setMaxApp(maxApp === it.id ? "" : it.id)}
                  >
                    {maxApp === it.id ? "Größe wiederherstellen" : "Maximieren"}
                  </button>
                ) : (
                  it?.kind === "app" && (
                    <div className="app-actions">
                      {supportsPreparedPhases(it.app)&&<button disabled={it.locked} onClick={()=>setPhaseSettingsId(it.id)}>Arbeitsphasen vorbereiten</button>}
                      {legacyPhaseWidget(it.app)&&<small>Vorhandene Arbeitsphasen bleiben unverändert. Für einen speicherbaren Plan ein neues Arbeitsphasen-Werkzeug einfügen.</small>}
                      <label>
                        <input
                          type="checkbox"
                          checked={!!it.proportional}
                          onChange={(e) =>
                            st.patch({
                              proportional: e.target.checked,
                              appViewport: e.target.checked
                                ? { w: it.w, h: it.h }
                                : undefined,
                            })
                          }
                        />
                        Seitenverhältnis beibehalten
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!it.global}
                          onChange={(e) =>
                            st.patch({ global: e.target.checked })
                          }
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
            chosen={chosen}
            choose={choose}
            move={(from, to) => {
              const ids = chosen.includes(doc.slides[from].id)
                ? chosen
                : [doc.slides[from].id];
              if (ids.includes(doc.slides[to].id)) return;
              const before = doc.slides
                .slice(0, to)
                .filter((sl) => !ids.includes(sl.id)).length;
              relocate(ids, before + (from < to ? 1 : 0));
            }}
            close={() => setNav(false)}
            context={(x, y, n) => openContext("slide", x, y, doc.slides[n].id)}
          />
        )}
        {palette && (
          <BoardPalette
            tool={boardTool}
            choose={(t) => {
              setBoardTool(t);
              if (t === "select") setPalette(false);
            }}
            color={inkColor}
            designColors={doc.design?.palette}
            weight={weight}
            setColor={(c, completed) => {
              setInkColors((prev) => ({ ...prev, [inkKind]: c }));
              if (completed && !pilotMode())
                void collection.update("color", { color: c }).catch(report);
            }}
            setWeight={(n) =>
              setInkWeights((prev) => ({ ...prev, [inkKind]: n }))
            }
            undo={st.undo}
            hasUndo={!!st.history.current.past.length}
            hasRedo={!!st.history.current.future.length}
          />
        )}
        {blackout && liveMode && (
          <button
            autoFocus
            className="blackout"
            aria-label="Präsentation wieder einblenden"
            onClick={() => setBlackout(false)}
          />
        )}
        {context && (ringAllowed && it ?
          <ActionRing key={context.hits[0]} x={context.x} y={context.y} live={liveMode}
            selection={ringSelection} resizeText={size=>st.patch({size})} action={contextAction} close={closeObjectContext}
            patch={patch=>{st.patch(patch);if(patch.cover&&liveMode)st.clear();closeObjectContext();}}
            more={()=>setContext(c=>c&&{...c,quick:false})} special={shortcut(it)}
            secondary={selected.length===1 && it.kind==="app" ?
              {icon:Play,label:"Neustart",title:"Neu starten · Freigaben widerrufen",run:()=>{setGeneration(g=>({...g,[it.id]:(g[it.id]??0)+1}));closeObjectContext();}} :
              selected.length===1 && it.chart && liveMode && rawTarget(it) ?
              {icon:Table2,label:"Rohdaten",run:()=>{setContext(null);openRaw(it);}}:undefined}/>
          : <ContextMenu x={context.x} y={context.y} close={()=>setContext(null)}>
            {context.type === "slide" ? (
              slideMenu
            ) : (
              <>
                {" "}
                {!it && (
                  <button
                    onClick={() => {
                      setContext(null);
                      add("text");
                    }}
                  >
                    Text hinzufügen
                  </button>
                )}
                {clipKind.current === "items" && (
                  <button onClick={() => contextAction("paste")}>
                    Einfügen
                  </button>
                )}{" "}
                {st.stack.some((obj) => obj.hidden) && (
                  <details>
                    <summary>Ausgeblendete Elemente</summary>
                    {st.stack
                      .filter((obj) => obj.hidden)
                      .map((obj) => (
                        <button
                          key={obj.id}
                          onClick={() => {
                            st.editElements((items) => {
                              const target = items.find((i) => i.id === obj.id);
                              if (target) target.hidden = false;
                            });
                            st.selectIds([obj.id]);
                            setContext(null);
                          }}
                        >
                          Einblenden ·{" "}
                          {obj.html?.replace(/<[^>]+>/g, " ").slice(0, 30) ||
                            obj.kind}
                        </button>
                      ))}
                  </details>
                )}
                {it && (
                  <>
                    {selected.length===1&&(it.kind==="image"||it.kind==="camera")&&
                      <button onClick={()=>void clipSelected()}>Ausschnitt / Text erkennen</button>}
                    {!liveMode&&selected.length===1&&it.kind==="image"&&needsSealedImage(it)&&<button onClick={()=>void clipSelected(true)}>Originalbild bewusst öffnen …</button>}
                    {selected.length===1&&it.kind==="camera"&&stills.has(it.id)&&<button onClick={()=>void compareCamera(it.id)}>Standbild im Materialvergleich zeigen</button>}
                    {selected.length===2&&compareImages.length===2&&
                      <button onClick={()=>void compareSelected()}>Bildvergleich öffnen</button>}
                    {it.kind==="table"&&it.table&&!it.table.ratings&&!it.statisticsSource&&!it.hidden&&(!liveMode||(!concealed(it,new Set(st.uncovered))&&shownAt(it,step)))&&
                      <button onClick={()=>openStatistics(it)}>Messwerte auswerten</button>}
                    {selected.length===1&&it.statisticsSource&&!it.locked&&<button onClick={()=>void detachStatistics(it.id)}>Auswertung entkoppeln (Momentaufnahme)</button>}
                    {liveMode&&selected.length===1&&it.kind==="timer"&&!it.wallClock&&!it.locked&&
                      <button onClick={()=>{setContext(null);setTimerSettingsId(it.id);}}>Timer einstellen</button>}
                    {liveMode&&it.chart&&!it.chart.life&&!it.locked&&
                      <button onClick={()=>openMeasurements(it.id)}>Messwert hinzufügen</button>}
                    {!liveMode&&selected.length===1&&!it.locked&&supportsPreparedPhases(it.app)&&<button onClick={()=>{setContext(null);setPhaseSettingsId(it.id);}}>Arbeitsphasen vorbereiten</button>}
                    {liveMode&&selected.length===1&&!it.locked&&(it.kind==="app"||it.kind==="timer")&&<details>
                      <summary>Gültigkeit und Sichtbarkeit</summary>
                      <button onClick={()=>{st.patch({temporary:!it.temporary});setContext(null);}}>{it.temporary?"Dauerhaft übernehmen":"Nur diese Stunde"}</button>
                      <button onClick={()=>{st.patch({global:!it.global});setContext(null);}}>{it.global?"Nur auf der Ursprungsfolie":"Auf allen Folien"}</button>
                    </details>}
                    {!pilotMode()&&<>
                      <button onClick={()=>remember(selected)}>Zwischenstand festhalten</button>
                      {!!s.states?.length&&<button onClick={compare}>Stände vergleichen</button>}
                      <button onClick={()=>void saveMethod(selected)}>Als Methodenvorlage speichern</button>
                    </>}
                    {selected.length>0&&selected.every(id=>s.items.some(o=>o.id===id&&!o.global&&!o.living&&o.workshop?.mode!=="living"))&&<>
                      <button onClick={()=>takeMaterials()}>In lebendige Methode umwandeln</button>
                      {s.items.filter(o=>o.workshop?.mode==="living"&&!o.locked&&!o.hidden&&(!liveMode||(!concealed(o,new Set(st.uncovered))&&shownAt(o,step)))).map((o,i)=><button key={o.id} onClick={()=>takeMaterials(o.id)}>Zur lebendigen Methode hinzufügen · {i+1} {o.workshop!.title}</button>)}
                    </>}
                    {selected.length===1&&it.living&&<button onClick={()=>livingAction(it.id,"whole")}>Gesamte Methode auswählen</button>}
                    {selected.length===1&&it.statement&&!it.locked&&<>
                      <button onClick={()=>{setContext(null);aim(it.id)}}>Punkt oder Bereich zuordnen</button>
                      <button onClick={()=>livingAction(it.id,"tray")}>Zurück in die Ablage</button>
                      {s.items.some(i=>i.connection?.ends[1].mark&&i.connection.ends[0].target===it.id)&&<button onClick={()=>livingAction(it.id,"clear")}>Zuordnung lösen</button>}
                    </>}
                    {selected.length===1&&(canStartRelation(it,st.stack)||isLine(it))&&<button onClick={()=>{
                      setContext(null);st.change(d=>{const sl=d.slides[index];sl.items.push(placeItem(livingDock(d,true),sl,d))});
                    }}>Farblegende hinzufügen</button>}
                    {selected.length===1&&canStartRelation(it,st.stack)&&(!liveMode||(!concealed(it,new Set(st.uncovered))&&shownAt(it,step)))&&<>
                      <button onClick={()=>addRelationCard(it.id)}>Neue Karte mit Pfeil</button>
                      <button onClick={()=>void connectExisting(it.id)}>Mit bestehender Karte verbinden</button>
                    </>}
                    {selected.length===1&&isLine(it)&&!it.locked&&<div className="method-link-tools">
                      {(["straight","curve","elbow"] as const).map((route,i)=><button key={route} aria-pressed={connector(it).route===route} onClick={()=>{st.patch({connection:{...connector(it),route}});setContext(null);}}>{["Gerade","Bogen","Knick"][i]}</button>)}
                      {(["+","−"] as const).map(effect=><button key={effect} title={"Wirkung "+effect} aria-pressed={connector(it).effect===effect} onClick={()=>{st.patch({connection:{...connector(it),effect:connector(it).effect===effect?undefined:effect}});setContext(null);}}>{effect}</button>)}
                    </div>}
                    {selected.length===1&&isLine(it)&&!it.locked&&<button onClick={()=>{labelSeed.current=false;st.setEditing(it.id);setContext(null);}}>Pfeilbeschriftung bearbeiten</button>}
                    {liveMode&&selected.length===1&&(it.kind==="app"||it.kind==="video")&&<>
                      <button onClick={()=>{setMaxApp(maxApp===it.id?"":it.id);setContext(null);}}>{maxApp===it.id?"Größe wiederherstellen":"Maximieren"}</button>
                      {it.kind==="app"&&<button disabled={it.locked} aria-pressed={!!it.proportional} onClick={()=>{st.patch({proportional:!it.proportional,appViewport:it.proportional?undefined:{w:it.w,h:it.h}});setContext(null);}}>Seitenverhältnis beibehalten</button>}
                      {it.kind==="app"&&<button onClick={()=>{setGeneration(g=>({...g,[it.id]:(g[it.id]??0)+1}));setContext(null);}}>Neu starten · Freigaben widerrufen</button>}
                    </>}
                    {liveMode&&st.stack.some(i=>selected.includes(i.id)&&i.cover)&&
                      <button disabled={st.stack.some(i=>selected.includes(i.id)&&i.locked)} onClick={()=>{st.patch({cover:false});setContext(null);}}>Abdeckung entfernen</button>}
                    {liveMode&&<button disabled={st.stack.some(i=>selected.includes(i.id)&&i.locked)} onClick={()=>{st.patch({cover:true});setContext(null);}}>Zu Beginn verdecken</button>}
                    {it.chart && !it.chart.life && !it.locked && (
                      <>
                        <button
                          onClick={() => {
                            setContext(null);
                            setPanel({ id: it.id });
                          }}
                        >
                          Diagrammdaten bearbeiten
                        </button>
                        {it.chart.source && (
                          <button
                            onClick={() => {
                              void detachChart(it.id);
                              setContext(null);
                            }}
                          >
                            Verbindung zur Tabelle lösen
                          </button>
                        )}
                      </>
                    )}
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
                                  valueSquare: obj.valueSquare?.triangle?"Nachhaltigkeitsdreieck":"Wertequadrat",
                                  workshop:"Methode",valueLegend: "Legende",
                                  ink: "Zeichnung",
                                  chart: "Diagramm",
                                  table: "Tabelle",
                                  audio: "Audio",
                                  video: "Video",
                                  camera: "Dokumentenkamera",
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
                    <button
                      onClick={() => {
                        action("copy");
                        clipKind.current = "items";
                        menuCopy.current = true;
                        try {
                          document.execCommand("copy");
                        } finally {
                          menuCopy.current = false;
                        }
                        closeObjectContext();
                      }}
                    >
                      Kopieren
                    </button>
                    {selected.length > 1 && (
                      <button onClick={() => contextAction("group")}>
                        Gruppieren
                      </button>
                    )}
                    {it.group && (
                      <button onClick={() => contextAction("ungroup")}>
                        Gruppe auflösen
                      </button>
                    )}
                    {selected.length > 1 &&
                      !st.stack.some(
                        (i) => selected.includes(i.id) && i.locked,
                      ) && (
                        <div className="selection-commands">
                          {[
                            ["left", "Links ausrichten"],
                            ["center", "Horizontal zentrieren"],
                            ["right", "Rechts ausrichten"],
                            ...(selected.length >= 3
                              ? [
                                  ["distribute", "Horizontal verteilen"],
                                  ["distributeY", "Vertikal verteilen"],
                                ]
                              : []),
                          ].map(([cmd, label]) => (
                            <button
                              key={cmd}
                              onClick={() => contextAction(cmd)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    {!["app", "audio", "video", "timer"].includes(it.kind) && (
                      <button
                        disabled={it.locked}
                        onClick={() => {
                          st.patch({ global: !it.global });
                          setContext(null);
                        }}
                      >
                        {it.global
                          ? "Nur auf dieser Folie"
                          : "Auf allen Folien"}
                      </button>
                    )}
                    <button
                      disabled={it.locked}
                      onClick={() => {
                        st.patch({ hidden: true });
                        setContext(null);
                      }}
                    >
                      Ausblenden
                    </button>
                    {selected.length === 1 && (
                      <details>
                        <summary>Einblendschritt und Folienlink</summary>
                        <label>
                          Einblendschritt{" "}
                          <input
                            type="number"
                            min={0}
                            max={999}
                            disabled={it.locked}
                            value={it.reveal ?? 0}
                            onChange={(e) =>
                              st.patch({
                                reveal: Math.min(
                                  999,
                                  Math.max(
                                    0,
                                    Math.round(Number(e.target.value) || 0),
                                  ),
                                ),
                              })
                            }
                          />
                        </label>
                        <label>
                          Folienlink{" "}
                          <select
                            aria-label="Zielfolie"
                            disabled={it.locked}
                            value={it.link ?? ""}
                            onChange={(e) =>
                              st.patch({ link: e.target.value || undefined })
                            }
                          >
                            <option value="">Kein Link</option>
                            {doc.slides
                              .filter((sl) => sl.id !== s.id)
                              .map((sl) => (
                                <option key={sl.id} value={sl.id}>
                                  {sl.name || "Ohne Titel"}
                                </option>
                              ))}
                          </select>
                        </label>
                      </details>
                    )}
                    <LayerButtons locked={it.locked} act={contextAction} />
                    <button
                      disabled={
                        !!brush && (brush.kind !== it.kind || it.locked)
                      }
                      onClick={() => {
                        if (brush) {
                          st.editElements((items) =>
                            items
                              .filter((i) => selected.includes(i.id))
                              .forEach((i) => applyFormat(i, brush)),
                          );
                          setBrush(null);
                        } else setBrush(captureFormat(it));
                        setContext(null);
                      }}
                    >
                      {brush ? "Format anwenden" : "Format aufnehmen"}
                    </button>
                    {brush && (
                      <button
                        onClick={() => {
                          setBrush(null);
                          setContext(null);
                        }}
                      >
                        Formatübertragung beenden
                      </button>
                    )}
                    <button onClick={() => contextAction("lock")}>
                      {it.locked ? "Entsperren" : "Fixieren"}
                    </button>
                    <button onClick={() => contextAction("duplicate")}>
                      Duplizieren
                    </button>
                    <button
                      disabled={ringSelection.some(obj=>obj.locked)}
                      onClick={() => contextAction("delete")}
                    >
                      Löschen
                    </button>
                  </>
                )}
              </>
            )}
          </ContextMenu>
        )}
        {liveMode && (
          <div className={"live-overlay " + (tools ? "expanded" : "")+(panning?" panning":"")}>
            <div className="live-navigation">
              {maxApp&&<IconButton title="Größe wiederherstellen" onClick={()=>setMaxApp("")}><Minimize2/></IconButton>}
              <IconButton
                title="Vorherige Folie"
                disabled={!index && !step}
                onClick={() => advance(-1)}
              >
                <ChevronLeft />
              </IconButton>
              <button type="button" className="live-slide-number" title="Zur Folie wechseln" aria-label="Zur Folie wechseln" onClick={()=>{setMenu("");setSlidePicker(true);}}>{index + 1} / {doc.slides.length}</button>
              <IconButton
                title="Nächste Folie"
                disabled={
                  index === doc.slides.length - 1 &&
                  !order.some((n) => n > step)
                }
                onClick={() => advance(1)}
              >
                <ChevronRight />
              </IconButton>
              <i />
              <IconButton title="Schülerergebnisse zeigen" onClick={()=>openResults()}
                onDragOver={e=>{if(e.dataTransfer.types.includes("Files")){e.preventDefault();e.dataTransfer.dropEffect="copy";}}}
                onDrop={e=>{e.preventDefault();e.stopPropagation();const files=Array.from(e.dataTransfer.files);if(files.length)openResults(files);}}>
                <FileText/>
              </IconButton>
              {liveZoom>1&&<><IconButton title="Ansicht verschieben" aria-pressed={panning} active={panning} onClick={togglePan}><Move/></IconButton>
                <IconButton title="Zur Gesamtansicht" onClick={()=>zoomLive(1)}><Minimize2/></IconButton></>}
              <IconButton title={largeBoard?"Kompakte Bedienflächen":"Große Bedienflächen"} aria-pressed={largeBoard} active={largeBoard} onClick={()=>setLargeBoard(v=>!v)}><Type/></IconButton>
              <IconButton title="Tafel" active={palette} onClick={toggleBoard}>
                <Pencil />
              </IconButton>
              <IconButton
                title="Bildschirm ausblenden (B)"
                onClick={() => setBlackout(true)}
              >
                <MonitorOff />
              </IconButton>
              <IconButton
                title={tools ? "Werkzeuge ausblenden" : "Werkzeuge einblenden"}
                active={tools}
                onClick={reveal}
              >
                {tools ? <PanelRightClose /> : <Plus />}
              </IconButton>
              <IconButton
                title="Rückgängig"
                disabled={!st.history.current.past.length}
                onClick={() => st.undo()}
              >
                <Undo2 />
              </IconButton>
              {tools && (
                <>
                  <div className="popup-host">
                    <IconButton title="Tafelansicht" onClick={e=>pop("live-view",e.currentTarget)}><ZoomIn/></IconButton>
                    {menu==="live-view"&&menuAnchor.current&&<Floating anchor={menuAnchor.current} close={()=>setMenu("")} className="popup live-view-menu" label="Tafelansicht">
                      <div className="zoom-row"><IconButton title="Ansicht verkleinern" disabled={liveZoom<=1} onClick={()=>zoomLive(liveZoom/1.5)}><Minus/></IconButton>
                      <button title="Gesamtansicht" onClick={()=>zoomLive(1)}>{Math.round(liveZoom*100)} %</button>
                      <IconButton title="Ansicht vergrößern" disabled={liveZoom>=4} onClick={()=>zoomLive(liveZoom*1.5)}><Plus/></IconButton></div>
                      <button disabled={!selected.length} onClick={focusSelection}>Auswahl vergrößern</button>
                      <button disabled={liveZoom<=1} onClick={togglePan}>{panning?"Objekte wieder bearbeiten":"Ansicht verschieben"}</button>
                    </Floating>}
                  </div>
                  <div className="popup-host">
                    <IconButton
                      title="Dateiausgabe"
                      onClick={(e) => pop("live-files", e.currentTarget)}
                    >
                      <MoreHorizontal />
                    </IconButton>
                    {menu === "live-files" && menuAnchor.current && (
                      <Floating
                        anchor={menuAnchor.current}
                        close={() => setMenu("")}
                        className="popup live-files"
                        label="Dateiausgabe"
                      >
                        {fileActions}
                      </Floating>
                    )}
                  </div>
                  <IconButton title="Neue Folie" onClick={() => st.newSlide()}>
                    <FilePlus2 />
                  </IconButton>
                  <IconButton
                    title="Referentenansicht öffnen"
                    onClick={refView}
                  >
                    <Monitor />
                  </IconButton>
                  <IconButton
                    title="Vollbild"
                    onClick={() =>
                      void presentationScreen("toggle").catch(report)
                    }
                  >
                    <Maximize2 />
                  </IconButton>
                </>
              )}
              <IconButton
                title="Live-Präsentation beenden"
                onClick={requestExit}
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
          accept={imageAccept}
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
        <input hidden ref={materialInput} type="file" multiple aria-label="Materialdateien einfügen"
          accept={imageAccept+",.pdf,application/pdf,.docx,.pptx,.mysteryboard,.zip,.goodnotes,"+mediaAccept}
          onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value="";void insertMaterialFiles(files);}}/>
        {finderNote && !liveMode && <div role="status" className="result-toast">{finderNote}</div>}
        {library && !liveMode && (
          <Library
            takeSlides={(from,ids) => {
              pasteSlides(captureSlides(from, ids), index + 1);
              setLibrary(false);
            }}
            location={libraryLocation}
            remember={setLibraryLocation}
            pictures={<PictureShelf doc={doc} store={collection} report={report} insert={pic=>{setLibrary(false);void insertPicture(pic);}}/>}
            templates={() => setTemplates(true)}
            applications={() => setApplications("manage")}
            external={external}
            flush={st.flush}
            w={w}
            update={st.update}
            close={() => setLibrary(false)}
            open={async (id,show) => {
              if (await st.open(id)) {
                focusSlide.current = true;
                if(show){ libraryReturn.current=show; setDirectPresentation(id); }
                setLibrary(false);
              }
            }}
            ask={ask}
            pdf={exportPDF}
            error={report}
          />
        )}
        {savedResult&&!!s.states?.length&&<button className="result-toast" onClick={compare}>{savedResult} gesichert · Vergleichen</button>}
        {results&&!!s.states?.length&&<Results doc={doc} current={{...currentResult(),name:"Aktuell"}} states={s.states}
          ask={ask} close={()=>compareResults(false)} change={states=>st.editSlide(sl=>{sl.states=states})}
          insert={useMethod} pdf={d=>void exportPDF(d)}/>}
        {templates && (!liveMode||templates==="methods") && (
          <Templates
            methodsOnly={templates==="methods"} selection={selected}
            w={w}
            source={doc}
            slideId={s.id}
            ask={ask}
            update={st.update}
            report={report}
            close={() => setTemplates(false)}
            insert={(snapshot,onSlide) => {
              if(snapshot.template?.method){useMethod(snapshot,onSlide);return;}
              pasteSlides(snapshot, index + 1);
              setTemplates(false);
              setLibrary(false);
            }}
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
                      ...widgetScope(scope),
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
        {timerSettings?.kind==="timer"&&<LiveTimerSettings key={timerSettings.id} it={timerSettings} close={()=>setTimerSettingsId(null)} save={patch=>{
          try{saveTimerSettings(timerSettings.id,patch);}catch(e){setTimerSettingsId(null);report(e);}
        }}/>}
        {phaseSettingsItem&&<PhasePlanDialog key={phaseSettingsItem.id} initial={phaseSettingsItem.phasePlan} close={()=>setPhaseSettingsId(null)} save={plan=>savePhaseSettings(phaseSettingsItem.id,plan)}/>}
        {liveMode&&slidePicker&&<LiveSlidePicker doc={doc} index={index} close={()=>setSlidePicker(false)} choose={n=>{setSlidePicker(false);go(n);}}/>}
        {measurementItem?.chart&&<LiveMeasurements key={measurementItem.id} doc={doc} it={measurementItem}
          close={()=>setMeasurementId(null)} add={input=>addLiveMeasurement(measurementItem.id,input)}
          raw={rawTarget(measurementItem)?()=>openRaw(measurementItem):undefined} details={()=>{setMeasurementId(null);setPanel({id:measurementItem.id});}}/>}
        {qualityReview&&<QualityReview review={qualityReview} doc={doc} close={closeQualityReview} jump={jumpToFinding}/>}
        {statsSource&&<StatisticsDialog table={statsSource.table} preferred={header=>preferredStatisticsColumns(doc,{...st.stack.find(i=>i.id===statsSource.id)!,table:statsSource.table},header)} close={()=>setStatsSource(null)} adopt={applyStatistics}/>}
        {resultFiles&&<MaterialWorkbench initialFiles={resultFiles} close={()=>setResultFiles(null)} adopt={applyMaterial} clip={setClipSource} compare={setCompareSources}/>}
        {compareSources&&<ImageCompare sources={compareSources} close={()=>setCompareSources(null)}/>}
        {clipSource&&<ClipMaterial src={clipSource} close={()=>setClipSource(null)} adopt={applyClip} adoptText={applyOCR}/>}
        {exit && (
          <Modal title="Live-Präsentation beenden" close={() => setExit(false)}>
            {pilotMode() ? (
              <button onClick={() => void finish("discard")}>
                Präsentation von vorne starten
              </button>
            ) : (
              <>
                <p>{exitDetails}. Wie möchtest du die Änderungen speichern?</p>
                <div className="exit-options">
                  <button className="primary" onClick={() => finish("copy")}>
                    <Copy />
                    Als Unterrichtsfassung speichern
                  </button>
                  <button onClick={() => finish("apply")}>
                    <Check />
                    Änderungen übernehmen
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
                ["Einblendung oder Folie wechseln", "← / → · Bild auf / ab"],
                ["Bildschirm aus- und einblenden", "B / ."],
                ["Gruppieren / Gruppe auflösen", "⌘G / ⌘⇧G"],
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
          <Modal title={busy} close={() => preparing.current?.abort()}>
            <progress />
            {preparing.current && (
              <footer>
                <button onClick={() => preparing.current?.abort()}>
                  Vorbereitung abbrechen
                </button>
              </footer>
            )}
          </Modal>
        )}
        {st.notice && (
          <Modal title="Hinweis" close={() => st.setNotice("")}>
            <p role="alert">{st.notice}</p>
            <footer>
              {finderLibrary&&st.saved.includes("fehl")&&<button onClick={saveRescue}>Kopie sichern</button>}
              <button onClick={() => st.setNotice("")}>Schließen</button>
            </footer>
          </Modal>
        )}
        {presenter && liveMode && (
          <Presenter
            uncovered={st.uncovered}
            win={presenter}
            doc={doc}
            index={index}
            clocks={clocks}
            step={step}
            blanked={blackout}
            advance={advance}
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
    </PersonalColors.Provider>
  );
}
