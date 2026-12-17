import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { blank, item } from "../src/model";
import { readWebFile, webExport, webTrial } from "../src/web-file";
import { visibleResult } from "../src/results";
import "./library-adapter";
import resources from "../desktop/app-resources.cjs";
import { openBoundedZip } from "../src/bounded-zip";

test("Webtest ist nur bei seinem eigenen Einstieg aktiv und begrenzt die Dateigröße schon vor dem Lesen", async () => {
  assert.equal(webTrial(), false);
  const file = new File([], "Test.folio");
  Object.defineProperty(file, "size", { value: 35000001 });
  let read = false;
  file.arrayBuffer = async () => {
    read = true;
    return new ArrayBuffer(0);
  };
  await assert.rejects(readWebFile(file), /zu groß/);
  assert.equal(read, false);
  const doc = blank("Übung");
  doc.template = { category: "Verkehr", method: "style" };
  const restored = await readWebFile(
    new File([webExport(doc)], "Vorlage.folio"),
  );
  assert.deepEqual(restored.template, doc.template);
  assert.equal(restored.id, doc.id);
});

test("Medien nur im Zwischenstand überleben den Webexport, ältere Dateien können defekte Pakete nicht vervollständigen", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "folio-web-datei-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const build = await resources.prepareBuild(
    root,
    resolve("tests/medien/Ton.wav"),
    true,
  );
  const pool = join(root, "pool");
  await resources.publish(pool, build.stage, [build.rev]);
  const doc = blank("Test");
  doc.version = 4;
  const sl = doc.slides[0];
  sl.items = [
    item("audio", {
      app: {
        id: "klang",
        entry: build.pages[0],
        name: "Klang",
        rev: build.rev,
      },
    }),
  ];
  sl.states = [visibleResult(doc, sl)];
  sl.items = [];
  assert.equal(sl.states[0].items.length, 1);
  const first = join(root, "Audio.folio");
  await resources.portable(pool, doc, first);
  const imported = await readWebFile(
    new File([await readFile(first)], "Audio.folio"),
  );
  assert.deepEqual(
    imported.slides[0].states,
    JSON.parse(JSON.stringify(sl.states)),
  );
  const data = new Uint8Array(await webExport(imported).arrayBuffer());
  const zip = openBoundedZip(data);
  assert.equal(zip.names.length, 3);
  const name = zip.names.find((p) => p.startsWith("blobs/"))!;
  assert.deepEqual(
    Buffer.from(await zip.read(name)),
    await readFile("tests/medien/Ton.wav"),
  );
  const bad = /beschädigt|unvollständig/;
  await assert.rejects(
    readWebFile(new File([JSON.stringify(doc)], "Fehlt.folio")),
    bad,
  );
  const bytes = Buffer.from(data);
  const pos = bytes.indexOf(name);
  assert.ok(pos > 0);
  bytes[pos + name.length + 8] ^= 1;
  await assert.rejects(readWebFile(new File([bytes], "Defekt.folio")), bad);
  assert.deepEqual(
    new Uint8Array(await webExport(imported).arrayBuffer()),
    data,
  );
});

test("Mac-Dokumente 1 bis 4 im Web ohne Bibliotheks- oder Sitzungsdaten erneut öffnen", async () => {
  for (const version of [1, 2, 3, 4] as const) {
    const doc = blank("Daten und Gruppen");
    doc.version = version;
    const table = item("table", { group: "paar" });
    const shape = item("shape", { group: "paar", rotation: 17, cover: true });
    doc.slides[0].items = [table, shape, item("camera")];
    const raw = {
      ...doc,
      revision: { id: "a".repeat(64) },
      library: { folder: "intern", favorite: true },
      live: { index: 1 },
    };
    const first = await readWebFile(
      new File([JSON.stringify(raw)], "Mac.folio"),
    );
    assert.equal(first.version, version === 1 ? 2 : version);
    for (const key of ["revision", "library", "live"])
      assert.equal(Object.hasOwn(first, key), false);
    assert.deepEqual(
      first.slides[0].items.map((i) => i.group),
      ["paar", "paar", undefined],
    );
    assert.equal(first.slides[0].items[1].rotation, 17);
    assert.equal(first.slides[0].items[1].cover, true);
    const second = await readWebFile(
      new File([webExport(first)], "Rückweg.folio"),
    );
    assert.deepEqual(second, first);
  }
  await assert.rejects(
    readWebFile(
      new File([JSON.stringify({ ...blank(), version: 5 })], "Neu.folio"),
    ),
    /beschädigt/,
  );
});
