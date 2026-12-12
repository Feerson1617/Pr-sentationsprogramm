import { defineConfig } from "vite";
const policy =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; media-src 'self' blob: folio-app:; frame-src 'self' folio-app:; object-src 'none'; form-action 'none'";
export default defineConfig({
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
