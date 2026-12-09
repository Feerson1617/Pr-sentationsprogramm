import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import {
  importBuild,
  revision,
  portable,
  importPortable,
  verifyBlob,
  resourceName,
} from "../desktop/app-resources.cjs";
import { copyResources } from "../desktop/app-library.cjs";
import { blank, item, endLive, startLive } from "../src/model";
import { verifiedDoc } from "../src/validation";
import "./library-adapter";
test("HTML-Datei, Projektordner und ZIP laufen aus unabhängigen, inhaltsadressierten Revisionen", async (t) => {
  const dir = await fs.mkdtemp(join(tmpdir(), "folio-apps-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const src = join(dir, "Web"),
    root = join(dir, "Material", ".folio-apps");
  await fs.mkdir(join(src, "assets"), { recursive: true });
  await fs.copyFile("tests/anwendungen/kontrast.html", join(src, "index.html"));
  await fs.writeFile(join(src, "assets", "data.bin"), Buffer.from([1, 2, 3]));
  const single = await importBuild(root, join(src, "index.html")),
    folder = await importBuild(root, src);
  execFileSync("zip", ["-q", "-r", join(dir, "Web.zip"), "."], { cwd: src });
  const zip = await importBuild(root, join(dir, "Web.zip"));
  assert.equal(zip.rev, folder.rev);
  assert.notEqual(single.rev, folder.rev);
  assert.deepEqual(zip.pages, ["index.html"]);
  await fs.writeFile(join(src, "index.html"), "<title>Neue Fassung</title>");
  const newer = await importBuild(root, src);
  assert.notEqual(folder.rev, newer.rev);
  await fs.rm(src, { recursive: true });
  const doc = blank();
  doc.slides[0].items.push(
    item("app", {
      app: {
        id: "modell",
        rev: folder.rev,
        entry: "index.html",
        name: "Modell",
      },
    }),
  );
  const target = join(dir, "Unterricht.folio");
  await portable(root, doc, target);
  const broken = structuredClone(doc);
  broken.slides[0].items[0].app!.entry = "fehlt.html";
  await assert.rejects(portable(root, broken, target), /Einstiegspunkt/);
  const dest = join(dir, "Ziel", ".folio-apps");
  const reopened = await importPortable(dest, target, (_kind, d) =>
    verifiedDoc(d),
  );
  assert.deepEqual(doc, reopened);
  const m = await revision(dest, folder.rev);
  for (const [, digest] of m.files) await verifyBlob(dest, digest);
  const copy = join(dir, "Sicherung");
  await copyResources(join(dir, "Material"), copy, [folder.rev]);
  assert.deepEqual(await revision(join(copy, ".folio-apps"), folder.rev), m);
  const binary = m.files.find(([n]) => n.endsWith(".bin"))[1];
  await fs.writeFile(join(root, "blobs", binary), "kaputt");
  await assert.rejects(portable(root, doc, target));
  assert.deepEqual(
    (await importPortable(dest, target, (_k, d) => verifiedDoc(d))).slides,
    doc.slides,
  );
  await assert.rejects(
    copyResources(join(dir, "Material"), join(dir, "Unvollständig"), [
      folder.rev,
    ]),
  );
});
test("Ressourcennamen sind relative, eindeutige Pfade und temporäre Unterrichtsanwendungen verlassen die Sitzung", () => {
  for (const name of [
    "",
    "/bild",
    "../bild",
    "a/../bild",
    "a\\bild",
    "D:/bild",
    "a//bild",
  ])
    assert.throws(() => resourceName(name));
  const d = blank(),
    w = startLive(
      {
        version: 1,
        active: d.id,
        entries: [{ doc: d, folder: "", favorite: false, touched: 0 }],
        folders: [],
        live: null,
      },
      0,
    );
  const a = item("app", { temporary: true, global: true });
  w.live!.doc.slides[0].items.push(a);
  w.live!.doc.slides[0].order = [a.id];
  for (const decision of ["apply", "copy", "discard"] as const) {
    const out = endLive(w, decision);
    assert.ok(
      out.entries.every((e) =>
        e.doc.slides.every(
          (s) =>
            !s.items.some((i) => i.id === a.id) && !s.order?.includes(a.id),
        ),
      ),
    );
  }
});
