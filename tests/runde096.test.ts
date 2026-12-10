import test from "node:test";
import a from "node:assert/strict";
import { item, blank } from "../src/model";
import { sideCrop, imageView } from "../src/image-crop";
import {
  grips,
  resizeSelection,
  gripPoint,
  selectionFrame,
} from "../src/transform";
import { snapAxis } from "../src/geometry";
import { cameraView } from "../src/camera/capture";
import { LibraryStore } from "./library-adapter";
import { command } from "../desktop/collection.cjs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const near = (x: number, y: number) =>
  a.ok(Math.abs(x - y) < 1e-6, `${x} ≠ ${y}`);
test("Seitlicher Bildzuschnitt bewahrt Originalmaßstab und Gegenanker bei Drehung", () => {
  for (const r of [0, 27, 90, -32])
    for (const grip of ["n", "s", "e", "w"] as const)
      for (const fit of ["contain", "cover", "fill"] as const) {
        const it = item("image", {
            w: 320,
            h: 180,
            rotation: r,
            fit,
            cropZoom: 1.75,
          }),
          [hx, hy] = grips[grip],
          f = selectionFrame([it]),
          v = imageView(it, 512, 384),
          anchor = gripPoint(f, -hx, -hy),
          edge = gripPoint(f, hx, hy),
          dx = (anchor.x - edge.x) * 0.2,
          dy = (anchor.y - edge.y) * 0.2;
        const cropped = { ...it, ...sideCrop(it, grip, dx, dy, 512, 384) },
          fixed = gripPoint(selectionFrame([cropped]), -hx, -hy);
        near(fixed.x, anchor.x);
        near(fixed.y, anchor.y);
        near(cropped.w / cropped.cropRect.w, it.w / v.w);
        near(cropped.h / cropped.cropRect.h, it.h / v.h);
        const undo = sideCrop(cropped, grip, -dx, -dy, 512, 384);
        for (const n of ["x", "y", "w", "h"] as const) {
          near(undo[n], it[n]);
          near(undo.cropRect[n], v[n]);
        }
        const corner = {
          ...cropped,
          ...resizeSelection([cropped], "se", { x: 45, y: 52 }).changes.get(
            it.id,
          ),
        };
        a.deepEqual(corner.cropRect, cropped.cropRect);
        near(corner.w / corner.h, cropped.w / cropped.h);
      }
});
test("Innere Ränder und gleiche Abstände mit Zahlen in beiden Achsen", () => {
  for (const extent of [720, 1280]) {
    const inset = 36;
    near(snapAxis(35, 90, extent, [], 6, false, [], inset)!.delta, 1);
    near(
      snapAxis(extent - inset - 89, 90, extent, [], 6, false, [], inset)!.delta,
      -1,
    );
    const o = [{ start: 196, size: 80 }],
      p = snapAxis(96, 40, extent, o, 6, false, o, inset)!;
    a.deepEqual(p.gaps, [
      [36, 96],
      [136, 196],
    ]);
    const row = [
        { start: 120, size: 66 },
        { start: 222, size: 77 },
      ],
      ext = snapAxis(336, 51, extent, row, 6, false, row, inset)!;
    near(ext.delta, -1);
    a.deepEqual(ext.gaps, [
      [186, 222],
      [299, 335],
    ]);
    near(snapAxis(35, 0, extent, [], 6, true, [], inset)!.delta, 1);
  }
});
test("Vierteldrehung und Zoom bleiben als normalisierter Kameraausschnitt umkehrbar", () => {
  const v = cameraView(2, 1, 100, 0);
  a.deepEqual(v, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
  a.deepEqual(cameraView(2, 4, 0, 100), { x: 0, y: 0.5, w: 0.5, h: 0.5 });
});
test("Sammlung und Farben bleiben bibliotheksbezogen und werden vollständig gesichert", async (t) => {
  const temp = await mkdtemp(join(tmpdir(), "folio-sammlung-"));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const root = join(temp, "Bilder"),
    local = join(temp, "Profil"),
    dest = join(temp, "Kopien");
  await mkdir(dest);
  const store = new LibraryStore(root, local);
  await store.open();
  const src =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=";
  const p = { name: "Symbol", w: 1, h: 1, thumb: src, src };
  const first = await command(root, "add", p);
  const id = first.images[0].id;
  a.equal((await command(root, "add", p)).images.length, 1);
  await command(root, "use", { id });
  await command(root, "rename", { id, name: "Wasser" });
  for (const c of ["#abcdef", "#112233", "#ABCDEF"])
    await command(root, "color", { color: c });
  const snapshot = await command(root, "list");
  a.deepEqual(snapshot.colors, ["#abcdef", "#112233"]);
  a.equal(snapshot.images[0].name, "Wasser");
  const doc = blank("Experiment");
  doc.media.icon = src;
  doc.slides[0].items.push(item("image", { asset: "icon" }));
  await store.save({
    changes: [
      {
        type: "project",
        id: doc.id,
        value: { doc, folder: "", favorite: false, touched: 1 },
      },
    ],
    active: doc.id,
    live: null,
  });
  const backup = await store.copyTo(dest);
  const restore = await new LibraryStore(backup, local).copyTo(dest, {
    restore: true,
  });
  a.deepEqual(await command(restore, "list"), snapshot);
  a.equal(await command(restore, "source", { id }), src);
  await command(root, "uncolor", { color: "#abcdef" });
  await command(root, "remove", { id });
  a.equal((await command(root, "list")).images.length, 0);
  a.equal((await store.open()).entries[0].doc.media.icon, src);
  a.deepEqual(await command(backup, "list"), snapshot);
  const path = join(backup, ".folio-sammlung.json");
  const modified = JSON.parse(await readFile(path, "utf8"));
  modified.colors = [];
  await writeFile(path, JSON.stringify(modified));
  await a.rejects(
    () => new LibraryStore(backup, local).copyTo(dest, { restore: true }),
    /Sicherung/,
  );
});
