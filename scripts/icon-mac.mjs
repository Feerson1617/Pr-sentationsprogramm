// Rebuild only after editing artwork/Folio.svg. Packaging uses the checked-in ICNS.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const temp = await mkdtemp(join(tmpdir(), "folio-art-")),
  dir = join(temp, "Folio.iconset");
try {
  await mkdir(dir);
  const source = await loadImage(await readFile("artwork/Folio.svg"));
  for (const size of [16, 32, 128, 256, 512])
    for (const scale of [1, 2]) {
      const px = size * scale,
        canvas = createCanvas(px, px),
        ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, px, px);
      const png = canvas.toBuffer("image/png");
      await writeFile(
        join(dir, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`),
        png,
      );
      if (px === 64) await writeFile("public/folio-icon.png", png);
    }
  execFileSync("iconutil", ["-c", "icns", "-o", "artwork/Folio.icns", dir]);
} finally {
  await rm(temp, { recursive: true, force: true });
}
