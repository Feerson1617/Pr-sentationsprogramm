import { test } from "node:test";
import assert from "node:assert/strict";
import { recognitionPng } from "../src/recognition-png";

test("OCR übergibt alle Bytewerte bei kleinen und großen Ausschnitten unverändert", async () => {
  const data = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (const width of [980, 1024, 1025, 4096]) {
    const calls: string[] = [];
    const canvas = {
      width,
      height: 1024,
      toDataURL(type: string) {
        calls.push("direct " + type);
        return "data:image/png;base64," + Buffer.from(data).toString("base64");
      },
      toBlob(done: BlobCallback, type: string) {
        calls.push("async " + type);
        queueMicrotask(() => done(new Blob([data], { type })));
      },
    };
    const result = await recognitionPng(canvas as HTMLCanvasElement);
    assert.deepEqual(new Uint8Array(result), data);
    assert.deepEqual(calls, [
      (width <= 1024 ? "direct" : "async") + " image/png",
    ]);
    assert.equal(canvas.width, 0);
  }
});

test("Fehlgeschlagene PNG-Erzeugung gibt den Ausschnitt frei und liefert keine Bilddaten", async () => {
  for (const width of [980, 4096]) {
    const canvas = {
      width,
      height: 1024,
      toDataURL: () => "data:,",
      toBlob: (done: BlobCallback) => done(null),
    };
    await assert.rejects(
      recognitionPng(canvas as HTMLCanvasElement),
      /nicht lesbar/,
    );
    assert.equal(canvas.width, 0);
  }
});
