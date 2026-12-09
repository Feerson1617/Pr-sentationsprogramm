import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function record(cdp, videoPath) {
  const frameDir = await mkdtemp(join(tmpdir(), "folio-frames-"));
  const frames = [];
  let serial = Promise.resolve();
  cdp.on("Page.screencastFrame", (f) => {
    void cdp
      .send("Page.screencastFrameAck", { sessionId: f.sessionId })
      .catch(() => {});
    const file = "frame-" + String(frames.length).padStart(6, "0") + ".jpg";
    frames.push({ file, t: f.metadata.timestamp });
    serial = serial.then(() =>
      writeFile(join(frameDir, file), Buffer.from(f.data, "base64")),
    );
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 74,
    maxWidth: 1120,
    maxHeight: 750,
    everyNthFrame: 2,
  });
  return async () => {
    await cdp.send("Page.stopScreencast");
    await cdp.detach();
    await serial;
    assert.ok(frames.length > 1);
    if (frames.length > 1) {
      let manifest = "";
      for (let i = 0; i < frames.length; i++) {
        manifest += "file '" + frames[i].file + "'\n";
        manifest +=
          "duration " +
          Math.max(
            0.03,
            (frames[i + 1]?.t ?? frames[i].t + 0.25) - frames[i].t,
          ) +
          "\n";
      }
      await writeFile(join(frameDir, "frames.txt"), manifest);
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
        join(frameDir, "frames.txt"),
        "-vf",
        "fps=12,scale=trunc(iw/2)*2:trunc(ih/2)*2",
        "-c:v",
        "libvpx-vp9",
        "-b:v",
        "0",
        "-crf",
        "38",
        "-threads",
        "2",
        videoPath,
      ]);
    }
    await rm(frameDir, { recursive: true, force: true });
  };
}
