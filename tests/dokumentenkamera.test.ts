import "./library-adapter";
import test from "node:test";
import assert from "node:assert/strict";
import { blank, item } from "../src/model";
import { readDoc } from "../src/validation";
test("Dokumentenkamera speichert ausschließlich Objekteigenschaften", () => {
  const doc = blank(),
    camera = item("camera", {
      rotation: 37,
      locked: true,
      reveal: 2,
      group: "Kameras",
    });
  doc.slides[0].items.push(camera);
  assert.deepEqual(readDoc(doc).slides[0].items[0], camera);
  for (const field of ["asset", "frame", "stream", "deviceId", "permission"]) {
    const changed = structuredClone(doc);
    Object.assign(changed.slides[0].items[0], { [field]: "unzulässig" });
    assert.throws(() => readDoc(changed));
  }
});
