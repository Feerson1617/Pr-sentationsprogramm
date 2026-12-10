import type { Workspace } from "./model";
import { startLive } from "./model";
import { verifiedDoc } from "./validation";
export const pilotMode = () =>
  !!document.querySelector('meta[name="folio-sco"]');
export const pilotApplications = new Map<string, string>();
export const pilotMedia = new Map<string, string>();
type API = {
  LMSInitialize: (v: string) => string;
  LMSFinish: (v: string) => string;
};
function adapter() {
  const locate = (start: Window | null) => {
    let win = start;
    for (let i = 0; win && i < 32; i++) {
      try {
        const api = (win as Window & { API?: API }).API;
        if (api) return api;
        if (win === win.parent) break;
        win = win.parent;
      } catch {
        break;
      }
    }
  };
  return locate(window) ?? locate(window.opener);
}
export function lifecycle() {
  const api = adapter();
  if (!api || api.LMSInitialize("") !== "true") return;
  const finish = (e: PageTransitionEvent) => {
    if (!e.persisted) {
      window.removeEventListener("pagehide", finish);
      api.LMSFinish("");
    }
  };
  window.addEventListener("pagehide", finish);
}
export async function pilotWorkspace(): Promise<Workspace> {
  const response = await fetch("./pilot.json");
  if (!response.ok) throw Error("SCORM-Präsentation fehlt.");
  const data = await response.json(),
    doc = await verifiedDoc(data.doc);
  for (const [rev, html] of Object.entries(data.applications ?? {}))
    if (typeof html === "string") pilotApplications.set(rev, html);
  for (const [rev, entry] of Object.entries(data.media ?? {}))
    if (
      /^[a-f0-9]{64}$/.test(rev) &&
      typeof entry === "string" &&
      /^clip\.(wav|mp4|m4a|mp3|webm|mov|ogg|aac|m4v)$/.test(entry)
    )
      pilotMedia.set(rev, "./media/" + rev + "/" + entry);
  lifecycle();
  return startLive(
    {
      version: 1,
      active: doc.id,
      entries: [{ doc, folder: "", favorite: false, touched: 0 }],
      folders: [],
      live: null,
    },
    0,
  );
}
