import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachLibrary, LibraryStore } from "./library-adapter";
import { blank } from "../src/model";
import { visibleResult } from "../src/results";
import { command } from "../desktop/collection.cjs";
import { hash } from "../desktop/library.cjs";

const project = (name: string, folder = "") => ({
  doc: blank(name),
  favorite: true,
  folder,
  touched: 123456,
});
const change = (value: ReturnType<typeof project>) => ({
  type: "project",
  id: value.doc.id,
  value,
});
const folder = (id: string, name: string, parent = "") => ({
  type: "folder",
  id,
  value: { id, name, parent },
});
const payload = (...changes: any[]) => ({
  changes,
  active: changes.find((c) => c.type === "project")?.id ?? "",
  live: null,
});
async function fixture(t: any) {
  const home = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), "folio-ort-")),
  );
  t.after(() => fs.rm(home, { recursive: true, force: true }));
  const root = join(home, "Bisher"),
    local = join(home, "Profil"),
    target = join(home, "Neu");
  await Promise.all([root, local, target].map((p) => fs.mkdir(p)));
  const config = join(local, "material.json");
  await fs.writeFile(config, JSON.stringify({ root }));
  let dest = target;
  const calls = new Map();
  function launch() {
    const { current } = attachLibrary({
      app: { getPath: (k: string) => (k === "userData" ? local : home) },
      dialog: {
        showOpenDialog: async () => ({ canceled: !dest, filePaths: [dest] }),
      },
      handle: (key: string, fn: Function) => calls.set(key, fn),
      window: () => ({}),
    });
    return current;
  }
  const current = launch();
  const call = (name: string, ...args: any[]) =>
    calls.get("library-" + name)(...args);
  await call("open", true);
  const create = async () => {
    await call("manage", "create");
    return current();
  };
  return {
    root,
    local,
    config,
    target,
    home,
    call,
    launch,
    current,
    create,
    select: (path: string) => {
      dest = path;
    },
  };
}
test("Finder-Bibliothek – verschachtelte Ordner, Autosicherung, Umbenennen, Verschieben, Neustart und Löschen", async (t) => {
  const { call, create, target, launch } = await fixture(t);
  await create();
  const entry = project("Sinne", "klasse");
  await call(
    "save",
    payload(
      folder("bio", "Biologie"),
      folder("klasse", "Klasse 8", "bio"),
      change(entry),
    ),
  );
  const file = join(target, "Biologie", "Klasse 8", "Sinne.folio");
  assert.equal(JSON.parse(await fs.readFile(file, "utf8")).id, entry.doc.id);
  await call(
    "save",
    payload(folder("bio", "Natur"), folder("klasse", "Klasse 9")),
  );
  await assert.rejects(fs.access(file));
  entry.doc.name = "Sehen";
  await call("save", payload(change(entry)));
  let next = join(target, "Klasse 9", "Sehen.folio");
  await fs.access(next);
  entry.folder = "bio";
  await call("save", payload(change(entry)));
  await assert.rejects(fs.access(next));
  next = join(target, "Natur", "Sehen.folio");
  for (let i = 0; i < 5; i++) {
    entry.doc.slides[0].name = "Stufe " + i;
    await call("save", payload(change(entry)));
  }
  assert.deepEqual(
    (await fs.readdir(join(target, "Natur"))).filter((s) => !s.startsWith(".")),
    ["Sehen.folio"],
  );
  launch();
  const { workspace, path } = await call("open", true);
  assert.equal(await fs.realpath(path), await fs.realpath(target));
  assert.equal(workspace.entries[0].doc.slides[0].name, "Stufe 4");
  assert.equal(workspace.entries[0].folder, "bio");
  assert.equal(workspace.entries[0].favorite, true);
  assert.ok((await call("versions", entry.doc.id)).length >= 5);
  await call(
    "save",
    payload({ type: "project", id: entry.doc.id, value: null }),
  );
  await assert.rejects(fs.access(next));
  assert.equal((await call("open")).workspace.entries.length, 0);
});
test("Finder-Bibliothek – externe Ordner und Dateiänderungen, getrennte Kopien und echte Dateinamen", async (t) => {
  const { call, create, target } = await fixture(t);
  await create();
  const entry = project("Küste");
  await call("save", payload(change(entry)));
  const ext = join(target, "Neue Mappe");
  await fs.mkdir(ext);
  await fs.rename(join(target, "Küste.folio"), join(ext, "Insel.folio"));
  assert.ok(await call("changed"));
  const { workspace } = await call("open", true);
  assert.equal(workspace.entries[0].doc.name, "Insel");
  assert.equal(workspace.folders[0].id, workspace.entries[0].folder);
  await fs.copyFile(join(ext, "Insel.folio"), join(ext, "Kopie.folio"));
  const again = await call("open");
  assert.equal(
    new Set(again.workspace.entries.map((e: any) => e.doc.id)).size,
    2,
  );
  assert.deepEqual(again.workspace.entries.map((e: any) => e.doc.name).sort(), [
    "Insel",
    "Kopie",
  ]);
});
test("Finder-Bibliothek – fremder Stand, gelöschte Datei und Namenskonflikt bleiben geschützt", async (t) => {
  const { call, create, target, local } = await fixture(t);
  await create();
  const entry = project("Stunde"),
    file = join(target, "Stunde.folio");
  await call("save", payload(change(entry)));
  const other = JSON.stringify({ ...blank("Stunde"), id: entry.doc.id });
  await fs.writeFile(file, other);
  entry.doc.slides[0].name = "Mein Stand";
  await assert.rejects(
    call("save", payload(change(entry))),
    /geändert|Konflikt/,
  );
  assert.equal(await fs.readFile(file, "utf8"), other);
  assert.ok((await fs.readdir(join(local, "Notfall"))).length);
  await fs.unlink(file);
  await assert.rejects(call("save", payload(change(entry))));
  await assert.rejects(fs.access(file));
});
test("Finder-Bibliothek – keine Überschreibung bei gleicher Bezeichnung oder manipuliertem Dateinamen", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  const a = project("Start"),
    b = project("Start");
  await call("save", payload(change(a), change(b)));
  const names = (await fs.readdir(target)).filter((n) => n.endsWith(".folio"));
  assert.equal(names.length, 2);
  assert.equal(
    JSON.parse(await fs.readFile(join(target, "Start.folio"), "utf8")).id,
    a.doc.id,
  );
  await call("save", payload(change(project("../Ablage"))));
  await assert.rejects(fs.access(join(home, "Ablage.folio")));
});
test("Finder-Bibliothek – nicht geladene und defekte Dateien, Offline-Bearbeitung, fehlendes Laufwerk", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  await fs.writeFile(join(target, ".Ferne.folio.icloud"), "");
  await fs.writeFile(join(target, "Defekt.folio"), '{"id":');
  const ready = project("Lokal");
  await call("save", payload(change(ready)));
  const { workspace } = await call("open");
  assert.equal(workspace.entries.length, 1);
  assert.ok(workspace.issues.length >= 2);
  const away = join(home, "Ausgeworfen");
  await fs.rename(target, away);
  await assert.rejects(call("save", payload(change(ready))));
  await assert.rejects(fs.access(target));
  await fs.mkdir(target);
  await assert.rejects(call("save", payload(change(ready))));
  assert.deepEqual(await fs.readdir(target), []);
});
test("Übernahme – alter Bestand, Vorlagen, Zwischenstände, Favoriten, Farben, lokale Historie und Rückkehr", async (t) => {
  const { root, local, call, select, target } = await fixture(t);
  const a = project("Küste", "bio"),
    b = project("Runde");
  b.doc.template = { category: "Methoden", method: "full" };
  const s = a.doc.slides[0];
  s.states = [visibleResult(a.doc, s)];
  await call("save", payload(folder("bio", "Biologie"), change(a), change(b)));
  await command(root, "color", { color: "#993366" });
  const before = await new LibraryStore(root, local).scan();
  const original = before.inventory;
  await call("manage", "transfer");
  const moved = await call("open");
  assert.equal(moved.workspace.entries.length, 2);
  assert.deepEqual(
    moved.workspace.entries.find((e: any) => e.doc.id === a.doc.id).doc
      .slides[0].states,
    before.entries.find((e: any) => e.doc.id === a.doc.id)!.doc.slides[0]
      .states,
  );
  assert.equal(
    moved.workspace.entries.find((e: any) => e.doc.id === b.doc.id).doc.template
      .method,
    "full",
  );
  assert.deepEqual((await command(target, "list")).colors, ["#993366"]);
  assert.deepEqual(
    (await new LibraryStore(root, local).scan()).inventory,
    original,
  );
  assert.ok(
    (await call("versions", a.doc.id)).some(
      (v: any) => v.key === before.bases.get("project:" + a.doc.id).key,
    ),
  );
  select(root);
  await call("manage", "open");
  assert.equal((await call("open")).workspace.entries.length, 2);
});
test("Übernahme – Abbruch, unvollständiges Original und verschachteltes Ziel wechseln den aktiven Pfad nicht", async (t) => {
  const { root, config, call, select, target } = await fixture(t);
  const initial = hash(await fs.readFile(config));
  select("");
  assert.equal(await call("manage", "transfer"), null);
  select(root);
  await assert.rejects(call("manage", "transfer"));
  await fs.writeFile(join(root, ".Fehlt.folio.icloud"), "");
  select(target);
  await assert.rejects(call("manage", "transfer"));
  assert.equal(hash(await fs.readFile(config)), initial);
});
test("Transport und Notfallkopie – eingebettete Anwendung allein im Zwischenstand überlebt Laufwerksausfall", async (t) => {
  const { call, create, target, home, select } = await fixture(t);
  const { item } = await import("../src/model");
  const resources = await import("../desktop/app-resources.cjs");
  await create();
  const entry = project("Versuch");
  const source = join(home, "Experiment.html");
  await fs.writeFile(source, "<title>Experiment</title><p>Versuch</p>");
  const app = await resources.importBuild(join(target, ".folio-apps"), source);
  const s = entry.doc.slides[0];
  s.items = [
    item("app", {
      app: {
        id: "modell",
        rev: app.rev,
        entry: "Experiment.html",
        name: "Modell",
      },
    }),
  ];
  s.states = [visibleResult(entry.doc, s)];
  s.items = [];
  entry.doc.version = 4;
  await call("save", payload(change(entry)));
  const exported = join(home, "Unterwegs.folio");
  await fs.copyFile(join(target, "Versuch.folio"), exported);
  const independent = join(home, "Fremdes Profil");
  const result = await resources.importPortable(
    independent,
    exported,
    async () => {},
  );
  assert.equal(result.slides[0].states[0].items[0].app.rev, app.rev);
  await fs.rename(target, join(home, "Getrennt"));
  entry.doc.name = "Weitergearbeitet";
  await assert.rejects(call("save", payload(change(entry))));
  select(home);
  const localCopy = await call("emergency");
  const again = await resources.importPortable(
    join(home, "Anderes Gerät"),
    localCopy,
    async () => {},
  );
  assert.equal(again.name, entry.doc.name);
  assert.equal(again.slides[0].states[0].items[0].app.rev, app.rev);
});
test("Sicherung und Wiederherstellung erhalten echte Ordner und leere Unterordner", async (t) => {
  const { call, create, home, current } = await fixture(t);
  await create();
  await call(
    "save",
    payload(
      folder("a", "A"),
      folder("b", "B", "a"),
      change(project("Blatt", "a")),
    ),
  );
  const backup = await current().copyTo(home);
  const restore = await new LibraryStore(backup, join(home, "Profil")).copyTo(
    home,
    { restore: true },
  );
  await fs.access(join(restore, "A", "B"));
  await fs.access(join(restore, "A", "Blatt.folio"));
});
test("Schreibfehler vor dem Austausch lässt die letzte lesbare Datei unangetastet", async (t) => {
  const { call, create, target, local } = await fixture(t);
  await create();
  const entry = project("Ausgang");
  await call("save", payload(change(entry)));
  const file = join(target, "Ausgang.folio");
  const original = await fs.readFile(file);
  const write = fs.writeFile;
  const mock = t.mock.method(
    fs,
    "writeFile",
    async (path: any, ...args: any[]) => {
      if (String(path).startsWith(target) && String(path).endsWith(".tmp"))
        throw Object.assign(Error("Test"), { code: "ENOSPC" });
      return (write as any)(path, ...args);
    },
  );
  entry.doc.slides[0].name = "Nächster Versuch";
  await assert.rejects(call("save", payload(change(entry))), /Notfallkopie/);
  mock.mock.restore();
  assert.deepEqual(await fs.readFile(file), original);
  assert.ok((await fs.readdir(join(local, "Notfall"))).length);
  await call("save", payload(change(entry)));
  assert.equal(
    JSON.parse(await fs.readFile(file, "utf8")).slides[0].name,
    "Nächster Versuch",
  );
});
test("Eine vor der Bearbeitung ausgetauschte Ordnerverknüpfung schreibt niemals außerhalb der Bibliothek", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  await call("save", payload(folder("a", "A")));
  const external = join(home, "extern");
  await fs.rename(join(target, "A"), external);
  await fs.symlink(external, join(target, "A"));
  await assert.rejects(call("save", payload(change(project("Test", "a")))));
  await assert.rejects(fs.access(join(external, "Test.folio")));
});

test("Finder – Metadaten des Finders blockieren das Auflösen eines leeren Ordners nicht",async t=>{
  const {call,create,target}=await fixture(t); await create();
  await call("save",payload(folder("bio","ÖKOLOGIE")));
  await call("save",payload(folder("bio","Ökologie")));
  assert.ok((await fs.readdir(target)).some(n=>n.normalize("NFC")==="Ökologie"));
  const path=join(target,"Ökologie");
  await fs.writeFile(join(path,".DS_Store"),"neutral");
  await call("save",payload({type:"folder",id:"bio",value:null}));
  await assert.rejects(fs.access(path));
});

test("Notfall – beschädigte lokale Medien erkennen, vollständige Kopie erst mit intakter Quelle ermöglichen",async t=>{
  const {call,create,home,target,select,current}=await fixture(t);await create();
  const {item}=await import("../src/model");
  const res=await import("../desktop/app-resources.cjs");
  const {rescueRoot}=await import("../desktop/finder-library.cjs");
  const file=join(home,"Versuch.html");
  await fs.writeFile(file,"<p>Neutraler Versuch</p>");
  const {rev}=await res.importBuild(join(target,".folio-apps"),file);
  const a=project("Vorlage");a.doc.template={category:"Methoden",method:"full"};
  a.doc.slides[0].items.push(item("app",{app:{id:"versuch",rev,entry:"Versuch.html",name:"Versuch"}}));
  await call("save",payload(change(a)));
  const base=join(rescueRoot(current()),".folio-apps");
  const m=await res.revision(base,rev);
  await fs.writeFile(join(base,"blobs",m.files[0][1]),"defekt");
  const away=join(home,"ausgeworfen");
  await fs.rename(target,away);
  a.doc.name="Bearbeitet";
  await assert.rejects(call("save",payload(change(a))),/Notfallkopie.*unvollständig|Medien.*fehlen/);
  const dest=join(home,"Ausgabe");await fs.mkdir(dest);select(dest);
  await assert.rejects(call("emergency"),/Medien.*fehlen|Ressourcen.*beschädigt/);
  assert.deepEqual(await fs.readdir(dest),[]);
  await fs.rename(away,target);
  const saved=await call("emergency");
  const copy=await res.importPortable(join(home,"Anderes Gerät"),saved,async()=>{});
  assert.equal(copy.slides[0].items[0].app.rev,rev);
  assert.equal(copy.name,"Bearbeitet");
});

test("Finder – Verlust der Bibliothekskennung bei Rückkehr zum gleichen Pfad verhindert jeden Schreibzugriff",async t=>{
  const {create,call,target,home}=await fixture(t);await create();
  const a=project("Kennung");
  await call("save",payload(change(a)));
  await fs.rename(target,join(home,"Beiseite"));await fs.mkdir(target);
  await assert.rejects(call("save",payload(change(a))));
  assert.deepEqual(await fs.readdir(target),[]);
});

test("Finder – extern verschobener Unterordner, reine Großschreibung, Unicode und unabhängige Kopie",async t=>{
  const {create,call,target,launch}=await fixture(t);await create();
  const a=project("Maße","id");
  await call("save",payload(folder("id","Grün"),change(a)));
  a.doc.name="MAßE";await call("save",payload(change(a)));
  await fs.mkdir(join(target,"Fach"));
  const dir=join(target,"Fach","Gru\u0308n");
  await fs.rename(join(target,"Grün"),dir);
  const name=join(dir,"MAßE.folio");
  await fs.copyFile(name,join(dir,"Ähnlich.folio"));
  assert.equal(await call("changed"),true);launch();
  const w=(await call("open")).workspace;
  assert.equal(w.entries.length,2);
  assert.equal(new Set(w.entries.map((e:any)=>e.doc.id)).size,2);
  assert.equal(w.entries.find((e:any)=>e.doc.id===a.doc.id).doc.name,"MAßE");
  assert.equal(w.folders.find((f:any)=>f.id==="id").parent,w.folders.find((f:any)=>f.name==="Fach").id);
});

test("Finder – Altbestand mit Bild, Ton, Video im Zwischenstand und Vorlagen-App bleibt nach Trennung portabel",async t=>{
 const {call,root,target,select,home}=await fixture(t);
 const {item}=await import("../src/model");
 const res=await import("../desktop/app-resources.cjs");
 const {createCanvas}=await import("@napi-rs/canvas");
 const a=project("Material"),b=project("Meine Methode");
 b.doc.template={category:"Methoden",method:"full"};
 const apps=join(root,".folio-apps");
 const page=join(home,"Beobachtung.html");
 await fs.writeFile(page,"<p>Versuch</p>");
 const importItem=async(kind:"video"|"audio"|"app",file:string)=>{
   const {stage,rev,pages}=await res.prepareBuild(home,file,kind!=="app");
   await res.publish(apps,stage,[rev]);
   return item(kind,{app:{id:kind,rev,name:kind,entry:pages[0]}});
 };
 const s=a.doc.slides[0];
 s.items=[await importItem("video","tests/medien/Bewegung.mp4")];
 s.states=[visibleResult(a.doc,s)];
 a.doc.version=4;
 a.doc.media.test=createCanvas(20,20).toDataURL("image/png");
 s.items=[item("image",{asset:"test"}),await importItem("audio","tests/medien/Ton.wav")];
 b.doc.slides[0].items=[await importItem("app",page)];
 await call("save",payload(change(a),change(b)));
 await call("manage","transfer");await call("open",true);
 const packs=await Promise.all([a,b].map(x=>fs.readFile(join(target,x.doc.name+".folio"))));
 await fs.rename(target,join(home,"Entfernt"));await fs.rename(root,join(home,"Original"));
 a.doc.name="Material A";b.doc.name="Vorlage B";
 await assert.rejects(call("save",payload(change(a),change(b))),/Notfallkopie auf diesem Mac/);
 const dest=join(home,"Ausgabe");await fs.mkdir(dest);select(dest);
 await call("emergency");
 assert.equal((await fs.readdir(dest)).length,2);
 for(const [i,x] of [a,b].entries()){
   const independent=join(home,"Gerät "+i);
   const transport=join(home,"Beispiel "+i+".folio");await fs.writeFile(transport,packs[i]);
   const original=await res.importPortable(independent,transport,async()=>{});
   const copy=await res.importPortable(join(home,"Nach Neustart "+i),join(dest,x.doc.name+" – Sicherung.folio"),async()=>{});
   assert.deepEqual(copy.slides,original.slides);
   assert.deepEqual(res.appRefs(copy),res.appRefs(x.doc));
   assert.deepEqual(copy.media,x.doc.media);
   assert.deepEqual(copy.template,x.doc.template);
 }
});

test("Wechsel – Änderung während der Übernahme stoppt die Aktivierung", async t=>{
 const {call,config,target,root}=await fixture(t);
 const a=project("Initial");await call("save",payload(change(a)));
 const prior=await fs.readFile(config);
 const open=fs.open;
 let changed=false;
 t.mock.method(fs,"open",async(...args:any[])=>{
   if(!changed && String(args[0]).startsWith(target) && String(args[0]).endsWith(".tmp")){
     changed=true;
     await fs.writeFile(join(root,"Extern.folio"),JSON.stringify(blank("Extern")));
   }
   return (open as any)(...args);
 });
 await assert.rejects(call("manage","transfer"),/geändert/);
 assert.equal(changed,true);
 assert.deepEqual(await fs.readFile(config),prior);
 assert.equal((await call("open")).workspace.entries.length,2);
});

test("Finder übernimmt nur zugestellte reguläre Dateien, prüft die Fassung und gibt keine Pfade aus", async () => {
  const {finderInbox} = await import("../desktop/open-files.cjs");
  const dir=await fs.mkdtemp(join(tmpdir(),"folio-eingang-"));
  try{
    const root=join(dir,"Bücher");
    await fs.mkdir(root);
    const f=join(dir,"Fremd.FOLIO"),doc=blank("Lektion");
    const data=JSON.stringify(doc);
    await fs.writeFile(f,data);
    const store=new LibraryStore(root,dir, async()=>{});
    const queue=finderInbox(()=>{});
    queue.add("datei.folio");
    queue.add(join(root,"fremd.txt"));
    assert.equal(await queue.next(store),null);
    queue.add(f);queue.add(f);
    const msg=await queue.next(store);
    assert.deepEqual(msg.doc,doc);
    assert.ok(!JSON.stringify(msg).includes(dir));
    assert.equal(await queue.next(store),null);
    const link=join(dir,"Verweis.folio");
    await fs.symlink(f,link);
    queue.add(link);
    assert.ok((await queue.next(store)).error);
    const own=join(root,"Eigen.folio");
    await fs.writeFile(own,data);
    store.bases.set("project:"+doc.id,{path:own,key:hash(data)});
    queue.add(own);
    assert.deepEqual(await queue.next(store),{id:doc.id});
    await fs.writeFile(own,"defekt");
    queue.add(own);
    assert.match((await queue.next(store)).error,/geändert/);
    assert.equal(await fs.readFile(f,"utf8"),data);
  }finally{await fs.rm(dir,{recursive:true,force:true})}
});

const cloudRoot = (home: string) =>
  join(home, "Library", "Mobile Documents", "com~apple~CloudDocs");

test("iCloud-Schalter kopiert den Gesamtbestand, merkt sich das Ziel und erhält beide Vorgänger", async (t) => {
  const { home, call, select, launch, root, local } = await fixture(t);
  select(""); // no picker
  const drive = cloudRoot(home);
  await fs.mkdir(drive, { recursive: true });
  const first = project("Versuch", "f"),
    sample = project("Vorlage");
  sample.doc.template = { category: "Methoden", method: "full" };
  await call(
    "save",
    payload(folder("f", "Biologie"), change(first), change(sample)),
  );
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  await command(root, "add", {
    src: png,
    thumb: png,
    w: 1,
    h: 1,
    name: "Probe",
  });
  await command(root, "color", { color: "#123456" });
  const before = (await new LibraryStore(root, local).scan()).inventory;
  const target = join(drive, "Folio");
  assert.equal((await call("open")).icloud, false);
  assert.deepEqual(
    await Promise.all([call("manage", "icloud"), call("manage", "icloud")]),
    [target, target],
  );
  assert.deepEqual(await fs.readdir(drive), ["Folio"]);
  launch();
  const next = await call("open");
  assert.equal(next.icloud, true);
  assert.equal(next.path, target);
  assert.equal(next.workspace.entries.length, 2);
  assert.ok(next.workspace.entries.every((e: any) => e.favorite));
  assert.ok(
    next.workspace.entries.some((e: any) => e.doc.template?.method === "full"),
  );
  assert.equal(next.workspace.folders[0].name, "Biologie");
  const collection = await command(target, "list");
  assert.deepEqual(collection.colors, ["#123456"]);
  assert.equal(
    await command(target, "source", { id: collection.images[0].id }),
    png,
  );
  const added = project("Nach dem Wechsel");
  await call("save", payload(change(added)));
  await fs.access(join(target, "Nach dem Wechsel.folio"));
  assert.deepEqual(
    (await new LibraryStore(root, local).scan()).inventory,
    before,
  );
  await fs.mkdir(join(home, "Folio-Materialbibliothek"));
  const off = await call("manage", "local");
  assert.equal(off, join(home, "Folio-Materialbibliothek 2"));
  launch();
  assert.equal((await call("open")).icloud, false);
  await fs.access(join(off, "Nach dem Wechsel.folio"));
  await fs.access(join(target, "Nach dem Wechsel.folio"));
  assert.deepEqual(await command(off, "list"), collection);
  assert.equal(await call("manage", "icloud"), join(drive, "Folio 2"));
  await fs.access(join(target, "Nach dem Wechsel.folio"));
});

test("iCloud abwesend, umgeleitet oder Quelldatei beschädigt – kein Wechsel und keine leere Ersatzbibliothek", async (t) => {
  const { home, call, config, target, root } = await fixture(t);
  const drive = cloudRoot(home);
  const before = await fs.readFile(config);
  await assert.rejects(call("manage", "icloud"), /iCloud Drive/);
  await assert.rejects(fs.stat(drive));
  await fs.mkdir(join(home, "Library", "Mobile Documents"), {
    recursive: true,
  });
  await fs.symlink(target, drive);
  await assert.rejects(call("manage", "icloud"), /iCloud Drive/);
  await fs.unlink(drive);
  await fs.mkdir(drive);
  await fs.writeFile(join(root, "Defekt.folio"), "{");
  await assert.rejects(call("manage", "icloud"));
  assert.deepEqual(await fs.readdir(drive), []);
  assert.deepEqual(await fs.readFile(config), before);
});

test("iCloud-Schalter schützt gleichnamige Platzhalter und fremde Ordner", async (t) => {
  const { home, call } = await fixture(t);
  const drive = cloudRoot(home);
  await fs.mkdir(join(drive, "FOLIO"), { recursive: true });
  await fs.writeFile(join(drive, ".Folio 2.icloud"), "Platzhalter");
  await call("save", payload(change(project("Material"))));
  assert.equal(await call("manage", "icloud"), join(drive, "Folio 3"));
  assert.deepEqual(await fs.readdir(join(drive, "FOLIO")), []);
  assert.equal(
    await fs.readFile(join(drive, ".Folio 2.icloud"), "utf8"),
    "Platzhalter",
  );
});

test("iCloud-Wechsel nach gesicherter Notfallkopie erlaubt, lokale Rettungsdatei bleibt erhalten", async (t) => {
  const { home, call, local, target, create, select } = await fixture(t);
  await create();
  const entry = project("Tafel");
  await call("save", payload(change(entry)));
  const offline = join(home, "Offline");
  await fs.rename(target, offline);
  entry.doc.slides[0].name = "Nachtrag";
  await assert.rejects(call("save", payload(change(entry))), /Notfallkopie/);
  await fs.rename(offline, target);
  await fs.mkdir(cloudRoot(home), { recursive: true });
  await assert.rejects(call("manage", "icloud"), /Notfallkopie/);
  const rescue = join(home, "Notfall");
  await fs.mkdir(rescue);
  select(rescue);
  const recovered = await call("emergency");
  assert.ok(recovered);
  const path = await call("manage", "icloud");
  assert.equal(path, join(cloudRoot(home), "Folio"));
  assert.ok((await fs.readdir(join(local, "Notfall"))).length);
  assert.match(await fs.readFile(recovered, "utf8"), /Nachtrag/);
});
