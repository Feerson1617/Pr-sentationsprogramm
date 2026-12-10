import { writeFile } from "node:fs/promises";
// Capture the Electron window directly while CDP is already recording its screencast.
export async function nativeScreenshot(app, path) {
  const png = await app.evaluate(async ({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().startsWith("folio://studio"),
    );
    const shot = await window.webContents.capturePage();
    if (shot.isEmpty()) throw Error("Leere Fensteraufnahme.");
    return shot.toPNG().toString("base64");
  });
  await writeFile(path, Buffer.from(png, "base64"));
}
