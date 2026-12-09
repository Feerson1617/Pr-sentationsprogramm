import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "./style.css";
import { App } from "./App";
import {
  loadWorkspace,
  saveWorkspace,
  readDoc,
  backup,
  backupWorkspace,
} from "./storage";
const root = createRoot(document.getElementById("root")!);
async function boot() {
  try {
    let w = await loadWorkspace();
    if (w) {
      try {
        if (w.version !== 1 || !w.entries.some((e) => e.doc.id === w?.active))
          throw Error();
        w.entries.forEach((e) => readDoc(e.doc));
        if (w.live) readDoc(w.live.doc);
        await backup(w);
      } catch {
        const recovery = await backupWorkspace();
        if (!recovery)
          throw Error("Die Bibliothek konnte nicht gelesen werden.");
        if (
          !window.confirm(
            "Die Bibliothek ist beschädigt. Letzte Sicherung wiederherstellen?",
          )
        )
          throw Error("Wiederherstellung abgebrochen.");
        w = recovery;
        await saveWorkspace(w);
      }
    } else {
      const response = await fetch("./examples/Licht-und-Schatten.folio");
      if (!response.ok)
        throw Error("Beispielpräsentation konnte nicht geladen werden.");
      const doc = readDoc(await response.json());
      w = {
        version: 1,
        entries: [{ doc, folder: "", favorite: false, touched: Date.now() }],
        active: doc.id,
        folders: [],
        live: null,
      };
      await saveWorkspace(w);
    }
    root.render(<App initial={w} />);
  } catch (e) {
    root.render(
      <main className="boot-error">
        <h1>Folio konnte nicht starten</h1>
        <p>{String(e)}</p>
        <button onClick={() => location.reload()}>Erneut versuchen</button>
      </main>,
    );
  }
}
if (navigator.locks) {
  void navigator.locks.request(
    "folio-library-writer",
    { ifAvailable: true },
    async (lock) => {
      if (!lock) {
        root.render(
          <main className="boot-error">
            <h1>Folio ist bereits geöffnet</h1>
            <p>Schließe das andere Editorfenster, um hier weiterzuarbeiten.</p>
            <button onClick={() => location.reload()}>Erneut öffnen</button>
          </main>,
        );
        return;
      }
      await boot();
      await new Promise<void>(() => {});
    },
  );
} else void boot();
