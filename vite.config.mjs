import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig } from "vite";
const policy =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; media-src 'self' blob: folio-app:; frame-src 'self' folio-app:; object-src 'none'; form-action 'none'";
// A running local clock may keep its frame across slides. Identify the shipped
// resources by the same content-addressed single-file manifest as prepareBuild.
const digest = data => createHash("sha256").update(data).digest("hex");
const timeRevisions = ["stoppuhr.html", "arbeitsphasen.html"].map(name => {
  const blob = digest(readFileSync(new URL("./public/unterricht/" + name, import.meta.url)));
  return digest(JSON.stringify({version: 1, files: [[name, blob]]}));
});
export default defineConfig({
  define: { __FOLIO_CLOCK_REVISIONS__: JSON.stringify(timeRevisions) },
  base: "./",
  server: { port: 3000 },
  plugins: [
    {
      name: "local-app-policy",
      apply: "build",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: { "http-equiv": "Content-Security-Policy", content: policy },
            injectTo: "head-prepend",
          },
        ];
      },
    },
  ],
  build: { chunkSizeWarningLimit: 850 },
});
