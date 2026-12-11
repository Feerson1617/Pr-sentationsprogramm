import test from "node:test";
import assert from "node:assert/strict";
import { pdfBundleEntries } from "../src/bounded-zip";
test("PDF-Ordnerexport: Reihenfolge, Metadaten, keine Vermischung mit Lernapps",()=>{
  assert.deepEqual(pdfBundleEntries(["B/10.pdf","B/2.PDF","__MACOSX/._2.PDF","B/.DS_Store"]),["B/2.PDF","B/10.pdf"]);
  assert.equal(pdfBundleEntries(["index.html","Material.pdf"]),null);
  assert.equal(pdfBundleEntries(["__MACOSX/._test.pdf"]),null);
  assert.equal(pdfBundleEntries(["Notebook.goodnotes"]),null);
});
