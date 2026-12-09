import { cp, mkdir, readdir } from "node:fs/promises";
for (const part of ["cmaps", "standard_fonts", "wasm"])
  await cp("node_modules/pdfjs-dist/" + part, "public/pdfjs/" + part, {
    recursive: true,
  });

for (const pkg of [
  "react",
  "react-dom",
  "scheduler",
  "dompurify",
  "@fontsource/dm-sans",
  "@fontsource/dm-serif-display",
  "lucide-react",
  "idb-keyval",
  "pdfjs-dist",
]) {
  const source = "node_modules/" + pkg;
  const dest = "public/legal/" + pkg;
  await mkdir(dest, { recursive: true });
  for (const file of await readdir(source))
    if (/^LICEN[CS]E|^NOTICE/.test(file))
      await cp(source + "/" + file, dest + "/" + file);
}
