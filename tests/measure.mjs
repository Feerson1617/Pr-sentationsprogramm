import { chromium } from "playwright-core";
import { writeFile, mkdir } from "node:fs/promises";
const [base, label] = process.argv.slice(2);
if (!base || !["Vorher", "Nachher"].includes(label))
  throw Error("Aufruf: node tests/measure.mjs URL Vorher|Nachher");
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  const rows = [];
  await mkdir("evidence", { recursive: true });
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
    [820, 620],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(base);
    await p.locator(".paper").waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    const box = await p.locator(".paper").boundingBox();
    rows.push({
      width,
      height,
      slideWidth: Math.round(box.width),
      slideHeight: Math.round(box.height),
      area: Math.round(box.width * box.height),
    });
    await p.screenshot({
      path: "evidence/" + label + "-" + width + "x" + height + ".png",
    });
  }
  await writeFile("evidence/" + label + ".json", JSON.stringify(rows, null, 2));
  console.table(rows);
} finally {
  await b.close();
}
