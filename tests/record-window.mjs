import { createCanvas, loadImage } from "@napi-rs/canvas";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
// Capture only the isolated Folio window, including its full-screen transitions.
export async function recordWindow(app, output) {
  const dir = await mkdtemp(join(tmpdir(), "folio-unterricht-film-")),
    frames = [];
  let active = true;
  const capture = async () => {
    const source = await app.evaluate(async ({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((w) =>
        w.webContents.getURL().startsWith("folio://studio"),
      );
      if (!win) return "";
      const image = await win.webContents.capturePage();
      return image.isEmpty()
        ? ""
        : image.resize({ width: 1280 }).toJPEG(86).toString("base64");
    });
    if (!source) return;
    const img = await loadImage(Buffer.from(source, "base64")),
      canvas = createCanvas(1280, 800),
      ctx = canvas.getContext("2d");
    ctx.fillStyle = "#222622";
    ctx.fillRect(0, 0, 1280, 800);
    const k = Math.min(1280 / img.width, 800 / img.height);
    ctx.drawImage(
      img,
      (1280 - img.width * k) / 2,
      (800 - img.height * k) / 2,
      img.width * k,
      img.height * k,
    );
    const file = frames.length + ".jpg";
    frames.push({ file, t: Date.now() });
    await writeFile(join(dir, file), canvas.toBuffer("image/jpeg", 84));
  };
  await capture();
  const run = (async () => {
    while (active) {
      await wait(140);
      if (active) await capture();
    }
  })();
  run.catch(() => {});
  return async () => {
    active = false;
    try {
      await run;
      await capture();
      if (frames.length < 10)
        throw Error("Zu wenige aufgezeichnete Fensterbilder");
      const list =
        frames
          .map(
            (v, i) =>
              "file '" +
              v.file +
              "'\nduration " +
              Math.max(0.05, ((frames[i + 1]?.t ?? v.t + 700) - v.t) / 1000),
          )
          .join("\n") +
        "\nfile '" +
        frames.at(-1).file +
        "'\n";
      await writeFile(join(dir, "film.txt"), list);
      execFileSync("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        join(dir, "film.txt"),
        "-vf",
        "fps=10",
        "-c:v",
        "libvpx-vp9",
        "-crf",
        "34",
        "-b:v",
        "0",
        "-threads",
        "2",
        output,
      ]);
      console.log(
        "Fensteraufnahme",
        frames.length,
        "Einzelbilder,",
        Math.round((frames.at(-1).t - frames[0].t) / 1000),
        "Sekunden",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };
}
