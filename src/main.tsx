import { webTrial, webWorkspace } from "./web-file";
import { pilotMode, pilotWorkspace } from "./scorm";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/dm-sans/latin-400-italic.css";
import "@fontsource/dm-sans/latin-700-italic.css";
import "@fontsource/dm-serif-display/latin-400-italic.css";
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-400-italic.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import "@fontsource/atkinson-hyperlegible/latin-700-italic.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "@fontsource/source-serif-4/latin-700.css";
import "@fontsource/source-serif-4/latin-700-italic.css";
import "@fontsource/barlow-condensed/latin-400.css";
import "@fontsource/barlow-condensed/latin-400-italic.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-700-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-700-italic.css";
import "@fontsource/nunito/latin-400.css";
import "@fontsource/nunito/latin-400-italic.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-700-italic.css";
import "@fontsource/stix-two-text/latin-400.css";
import "@fontsource/stix-two-text/greek-400.css";
import "@fontsource/stix-two-text/latin-400-italic.css";
import "@fontsource/stix-two-text/greek-400-italic.css";
import "@fontsource/stix-two-text/latin-700.css";
import "@fontsource/stix-two-text/greek-700.css";
import "@fontsource/stix-two-text/latin-700-italic.css";
import "@fontsource/stix-two-text/greek-700-italic.css";
import "./style.css";
import { App } from "./App";
import { loadWorkspace } from "./storage";
const root = createRoot(document.getElementById("root")!);
async function boot() {
  try {
    const w = webTrial() ? webWorkspace() : pilotMode() ? await pilotWorkspace() : await loadWorkspace();
    root.render(<App initial={w} />);
  } catch (e) {
    root.render(
      <main className="boot-error">
        <h1>Folio konnte nicht starten</h1>
        <p>Der Speicherort ist nicht erreichbar oder konnte nicht gelesen werden. Bitte Laufwerk und Download prüfen.</p>
        {window.folioDesktop?.emergency&&<button onClick={async()=>{try{if(await window.folioDesktop!.emergency())alert("Separate Kopie gespeichert.")}catch(err){alert(String(err))}}}>Lokale Notfallkopie sichern</button>}
        <button onClick={() => location.reload()}>Erneut versuchen</button>
        {window.folioDesktop?.manage && (
          <button
            onClick={async () => {
              try {
                if (await window.folioDesktop!.manage("open"))
                  location.reload();
              } catch (err) {
                alert(String(err));
              }
            }}
          >
            Bibliotheksordner wählen
          </button>
        )}
      </main>,
    );
  }
}
if (!pilotMode() && !webTrial() && navigator.locks) {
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
