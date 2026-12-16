import { useEffect, useRef, useState } from "react";
import { documentIds, reserveId } from "./model";
import type { useStudio } from "./useStudio";
import { verifiedDoc } from "./validation";

export function useFinderOpen(
  st: ReturnType<typeof useStudio>,
  close: () => void,
  templates: () => void,
) {
  const current = useRef({ st, close, templates });
  current.current = { st, close, templates };
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(id);
  }, [note]);

  const copies = useRef(new Map<string, string>());
  const pending =
    useRef<
      Awaited<ReturnType<NonNullable<Window["folioDesktop"]>["finderNext"]>>
    >(null);
  const chain = useRef(Promise.resolve());
  useEffect(() => {
    const api = window.folioDesktop;
    if (!api?.onFinderOpen || st.live) return;
    let active = true;
    async function drain() {
      while (active && !current.current.st.live) {
        pending.current ??= await api!.finderNext();
        const file = pending.current;
        if (!file || !active || current.current.st.live) return;
        if ("error" in file) {
          pending.current = null;
          current.current.st.report(file.error);
          continue;
        }
        if (!(await current.current.st.flush())) return;
        if (!active || current.current.st.live) return;
        let id = "id" in file ? file.id : copies.current.get(file.key);
        let copied = false;
        if (
          "doc" in file &&
          !current.current.st.w.entries.some((e) => e.doc.id === id)
        ) {
          const doc = await verifiedDoc(file.doc);
          if (!active || current.current.st.live) return;
          current.current.st.update((w) => {
            if (w.entries.some((e) => e.doc.id === doc.id))
              doc.id = reserveId(documentIds(doc));
            return {
              ...w,
              entries: [
                ...w.entries,
                { doc, folder: "", favorite: false, touched: Date.now() },
              ],
            };
          });
          id = doc.id;
          copies.current.set(file.key, id);
          copied = true;
          if (!(await current.current.st.flush())) return;
          if (!active || current.current.st.live) return;
          if (doc.template) {
            pending.current = null;
            current.current.templates();
            continue;
          }
        }
        if (!id) throw Error();
        const same = current.current.st.w.active === id;
        if (
          current.current.st.w.entries.find((e) => e.doc.id === id)?.doc
            .template
        ) {
          current.current.templates();
        } else if (same || (await current.current.st.open(id))) {
          current.current.close();
          setNote(
            copied
              ? "Als Kopie geöffnet · Original bleibt unverändert"
              : same
                ? "Bereits geöffnet"
                : "Geöffnet",
          );
        } else if (current.current.st.live) return;

        pending.current = null;
      }
    }
    function wake() {
      chain.current = chain.current.then(drain).catch(() => {
        pending.current = null;
        if (active)
          current.current.st.report(
            "Folio-Datei konnte nicht geöffnet werden. Bitte Inhalt und Medien prüfen.",
          );
      });
    }
    const remove = api.onFinderOpen(wake);
    wake();
    return () => {
      active = false;
      remove();
    };
  }, [!!st.live]);
  return note;
}
