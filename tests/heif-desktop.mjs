import {clickInsertTool} from "./insert-tool.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  copyFile,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron } from "playwright-core";
import { blank, item } from "../src/model.ts";

const [bundle, portrait, landscape, output, phase] = process.argv.slice(2);
const temp = await mkdtemp(join(tmpdir(), "folio-heif-test-"));
const profile = join(temp, "Profil"),
  root = join(temp, "Material");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const src = [resolve(portrait), resolve(landscape)];
const initial = await Promise.all(
  src.map(async (file) => hash(await readFile(file))),
);
await mkdir(profile);
await mkdir(root);
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const testDoc = blank("Bildimport");
testDoc.slides[0].items = [
  item("shape", {
    x: 70,
    y: 120,
    w: 230,
    h: 150,
    fill: "#aa3377",
    html: "Bildtest",
  }),
  item("shape", { x: 865, y: 390, w: 140, h: 110, fill: "#168367" }),
];
await writeFile(join(root, "Neutral.folio"), JSON.stringify(testDoc));
const heif = join(temp, "Quer.HeIf"),
  broken = join(temp, "Fehler.HeIc");
await copyFile(src[1], heif);
await writeFile(broken, Buffer.from("kein Bild"));
const synthetic = join(temp, "Screenshot.PNG"),
  shot = join(temp, "Screenshot.HeIC");
let app, p;
try {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(30_000);
  let paper = p.locator(".paper");
  let pictures = paper.locator('[data-kind="image"] img');
  await paper.waitFor();
  await paper.screenshot({ path: synthetic });
  execFileSync("/usr/bin/sips", [
    "-s",
    "format",
    "heic",
    synthetic,
    "-o",
    shot,
  ]);
  const dimensions = async (count) => {
    await p.waitForFunction(
      (n) =>
        document.querySelectorAll('.paper [data-kind="image"] img').length ===
        n,
      count,
    );
    return pictures.evaluateAll(async (arr) =>
      Promise.all(
        arr.map(async (img) => {
          await img.decode();
          assertPNG(img.src);
          return [img.naturalWidth, img.naturalHeight];
          function assertPNG(s) {
            if (!s.startsWith("data:image/png;base64,"))
              throw Error(s.slice(0, 40));
          }
        }),
      ),
    );
  };
  const chooser = async (label, paths) => {
    const event = p.waitForEvent("filechooser");
    await p.getByTitle(label, { exact: true }).click();
    await (await event).setFiles(paths);
  };
  const status = (name) => p.getByText(name, { exact: false }).last();
  const drop = async (files, target = paper) => {
    const cdp = await p.context().newCDPSession(p);
    const b = await target.boundingBox();
    for (const type of ["dragEnter", "dragOver", "drop"]) {
      await cdp.send("Input.dispatchDragEvent", {
        type,
        x: b.x + b.width * 0.4,
        y: b.y + b.height * 0.55,
        data: { items: [], files, dragOperationsMask: 1 },
      });
    }
    await cdp.detach();
  };
  const macPaste = async (mode, files, count) => {
    const child = spawn(
      "/usr/bin/swift",
      ["tests/heif-pasteboard.swift", mode, ...files],
      { stdio: ["pipe", "pipe", "inherit"] },
    );
    const exited = once(child, "exit");
    try {
      await Promise.race([
        once(child.stdout, "data"),
        exited.then(() => {
          throw Error("macOS-Zwischenablage konnte nicht vorbereitet werden.");
        }),
      ]);
      await paper.click({ position: { x: 8, y: 8 } });
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].webContents.paste(),
      );
      return await dimensions(count);
    } finally {
      child.stdin.end("\n");
      await exited;
    }
  };

  if (phase === "vorher") {
    await drop([shot]);
    await status("Dieses Dateiformat wird noch nicht unterstützt").waitFor();
    assert.equal(await pictures.count(), 0);
    console.log("0.9.6: Reale HEIC-Datei per Dateidrag abgelehnt.");
  } else {
    const shotSize = await p.evaluate(
      async (data) => {
        const img = new Image();
        img.src = data;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      },
      "data:image/png;base64," + (await readFile(synthetic)).toString("base64"),
    );
    await chooser("Bild importieren", [src[0], shot]);
    assert.deepEqual(await dimensions(2), [[3024, 4032], shotSize]);
    console.log(
      "Dateiauswahl mit zwei HEIC-Dateien, echtes iPhone-Hochformat und HEIC aus neutralem Mac-Fenster",
      shotSize,
    );
    await drop([heif]);
    assert.deepEqual((await dimensions(3))[2], [2643, 1960]);
    console.log(
      "Nativer CDP-Dateidrag mit gemischter HEIF-Endung und echtem iPhone-Querformat.",
    );
    await macPaste("bytes", [shot], 4);
    await macPaste("files", [src[0], heif], 6);
    console.log(
      "Echte macOS-Zwischenablage mit HEIC-Bilddaten und zwei kopierten Dateireferenzen.",
    );
    await clickInsertTool(p.getByTitle("Zugefügte Bilder", { exact: true }));
    const shelf = p.locator(".picture-shelf");
    await chooser("Bilder zur Sammlung hinzufügen", [shot, heif]);
    await p.waitForFunction(
      async () => {
        const state = await window.folioDesktop.collection("list");
        return state.images.length === 2;
      },
      null,
      { polling: 300 },
    );
    await p.keyboard.press("Escape");
    await clickInsertTool(p.getByTitle("Zugefügte Bilder", { exact: true }));
    await shelf.getByTitle("Screenshot.HeIC", { exact: true }).waitFor();
    await shelf.getByTitle("Quer.HeIf", { exact: true }).waitFor();
    const collection = await p.evaluate(() =>
      window.folioDesktop.collection("list"),
    );
    assert.deepEqual(
      collection.images.map((image) => [image.w, image.h]),
      [shotSize, [2643, 1960]],
    );
    await shelf.getByTitle("Screenshot.HeIC", { exact: true }).click();
    await dimensions(7);
    console.log(
      "Bildsammlung: Mehrfachimport, Maße und Einfügen einer wiederverwendbaren PNG-Ressource.",
    );
    await drop([broken]);
    await status("macOS konnte das HEIC-/HEIF-Bild nicht lesen").waitFor();
    assert.equal(await pictures.count(), 7);
    await p
      .getByRole("dialog", { name: "Hinweis" })
      .getByText("Schließen", { exact: true })
      .click();

    await p
      .getByRole("button", { name: "Live präsentieren", exact: true })
      .click();
    await p.locator(".studio.live").waitFor();
    await macPaste("bytes", [shot], 8);
    await drop([heif]);
    await dimensions(9);
    await chooser("Bild importieren", [shot]);
    await dimensions(10);
    await p.getByTitle("Live-Präsentation beenden").click();
    await p
      .getByRole("button", { name: "Änderungen übernehmen", exact: true })
      .click();
    await dimensions(10);
    console.log(
      "Live-Präsentation: Einfügen aus der Zwischenablage, Dateidrag und regulärer Bildimport.",
    );
    const doc = await p.evaluate(async () => {
      await window.folioFlushForClose();
      const w = (await window.folioDesktop.open()).workspace;
      return w.entries.find((i) => i.doc.id === w.active).doc;
    });
    const images = doc.slides[0].items.filter((it) => it.kind === "image");
    assert.equal(images.length, 10);
    assert.ok(
      Object.values(doc.media).every((s) =>
        s.startsWith("data:image/png;base64,"),
      ),
    );
    const neutral = structuredClone(doc);
    neutral.slides[0].items = [images[1]];
    neutral.media = { [images[1].asset]: doc.media[images[1].asset] };
    await writeFile(resolve(output, "Neutral.folio"), JSON.stringify(neutral));
    const pdf = join(temp, "Bildimport.pdf");
    await app.evaluate(({ dialog }, path) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: path });
    }, pdf);
    await p
      .getByRole("button", { name: "Materialbibliothek", exact: true })
      .click();
    await p
      .locator("article")
      .filter({ hasText: "Bildimport" })
      .getByTitle("Als PDF exportieren")
      .click();
    await p.getByRole("button", { name: "Exportieren", exact: true }).click();
    for (let attempt = 0; attempt < 120; attempt++) {
      if (
        await readFile(pdf).then(
          () => true,
          () => false,
        )
      )
        break;
      await p.waitForTimeout(100);
    }
    execFileSync("python3", [
      "-c",
      "import pymupdf,sys; p=pymupdf.open(sys.argv[1]); assert p[0].get_images()",
      pdf,
    ]);
    console.log("Der native PDF-Export enthält die importierten Bilder.");
    await app.close();
    app = await _electron.launch({
      executablePath: resolve(bundle, "Contents/MacOS/Folio"),
      args: ["--user-data-dir=" + profile],
      env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
    });
    p = await app.firstWindow();
    paper = p.locator(".paper");
    pictures = paper.locator('[data-kind="image"] img');
    await dimensions(10);
    assert.equal(
      (await p.evaluate(() => window.folioDesktop.collection("list"))).images
        .length,
      2,
    );
    console.log(
      "Alle PNG-Ressourcen und die Sammlung sind nach einem App-Neustart verfügbar.",
    );
  }
  assert.deepEqual(
    await Promise.all(src.map(async (file) => hash(await readFile(file)))),
    initial,
  );
} finally {
  await app?.close();
  await rm(temp, { recursive: true, force: true });
}
