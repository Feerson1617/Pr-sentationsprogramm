const { dialog, systemPreferences } = require("electron");
const { randomUUID } = require("node:crypto");
// A short-lived acquisition grant applies only to the trusted studio main frame.
// Imported applications use their own per-instance permission records.
function documentCamera(window, handle) {
  const grants = new Map();
  handle("camera-acquire", async () => {
    const owner = window();
    if (!owner || owner.isDestroyed())
      throw Error("Folio-Fenster geschlossen.");
    const answer = await dialog.showMessageBox(owner, {
      type: "question",
      message: "Dokumentenkamera für diese Aufnahme freigeben?",
      detail: "Folio verwendet ausschließlich den ausgewählten Videoeingang.",
      buttons: ["Ablehnen", "Kamera freigeben"],
      defaultId: 0,
      cancelId: 0,
    });
    if (answer.response !== 1) throw Error("Kamerafreigabe abgelehnt.");
    if (
      process.platform === "darwin" &&
      !(await systemPreferences.askForMediaAccess("camera"))
    )
      throw Error(
        "macOS hat den Kamerazugriff abgelehnt. Die Freigabe steht unter Datenschutz & Sicherheit → Kamera.",
      );
    if (owner.isDestroyed() || window() !== owner)
      throw Error("Kameraanforderung abgelaufen.");
    const key = randomUUID();
    grants.set(key, { owner, expires: Date.now() + 60000 });
    return key;
  });
  handle("camera-release", (key) => {
    grants.delete(key);
  });
  return (wc, url) => {
    if (
      !wc ||
      wc !== window()?.webContents ||
      ![
        "folio://studio",
        "folio://studio/",
        "folio://studio/index.html",
      ].includes(url)
    )
      return false;
    for (const [key, g] of grants) {
      if (g.expires <= Date.now() || g.owner.isDestroyed()) grants.delete(key);
      else if (g.owner.webContents === wc) return true;
    }
    return false;
  };
}
module.exports = { documentCamera };
