import { useEffect, useRef, useState } from "react";
import { type Doc, type Entry, type Workspace } from "./model";
import { Modal, type Ask } from "./ui";
import { fullEntry } from "./storage";
import { makeTemplate } from "./slide-transfer";

export function Templates({
  w,
  source,
  slideId,
  ask,
  update,
  insert,
  close,
  report,
}: {
  w: Workspace;
  source: Doc;
  slideId: string;
  ask: Ask;
  update: (fn: (w: Workspace) => Workspace) => void;
  insert: (doc: Doc) => void;
  close: () => void;
  report: (err: unknown) => void;
}) {
  const [query, search] = useState(""),
    [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const all = w.entries
    .filter((e) => e.doc.template)
    .sort(
      (a, b) =>
        a.doc.template!.category.localeCompare(
          b.doc.template!.category,
          "de",
        ) || a.doc.name.localeCompare(b.doc.name, "de"),
    );
  async function act(e: Entry, op: string) {
    if (busy) return;
    setBusy(true);
    try {
      if (op === "insert") {
        const snapshot = (await fullEntry(e)).doc;
        if (mounted.current) insert(snapshot);
        return;
      }
      if (op === "delete") {
        if (
          await ask(
            "Vorlage löschen?",
            "Löschen",
            [],
            e.doc.name + " · Eingefügte Folien bleiben erhalten.",
          )
        )
          update((w) => ({
            ...w,
            entries: w.entries.filter((a) => a.doc.id !== e.doc.id),
          }));
        return;
      }
      let next: Doc;
      if (op === "update") {
        if (
          !(await ask(
            "Vorlage aktualisieren?",
            "Aktualisieren",
            [],
            e.doc.name +
              " durch die aktuelle Folie „" +
              source.slides.find((s) => s.id === slideId)!.name +
              "“ ersetzen? Eingefügte Kopien bleiben unverändert.",
          ))
        )
          return;
        next = {
          ...makeTemplate(
            source,
            slideId,
            e.doc.name,
            e.doc.template!.category,
          ),
          id: e.doc.id,
        };
      } else {
        const result = await ask(
          "Vorlage organisieren",
          "Speichern",
          templateFields(e.doc.name, e.doc.template!.category),
        );
        if (!result) return;
        next = {
          ...(await fullEntry(e)).doc,
          name: result.name.trim().slice(0, 200),
          template: { category: result.category.trim().slice(0, 120) },
        };
      }
      if (!mounted.current) return;
      update((w) => ({
        ...w,
        entries: w.entries.map((a) =>
          a.doc.id === e.doc.id
            ? {
                doc: next,
                folder: a.folder,
                favorite: a.favorite,
                touched: Date.now(),
              }
            : a,
        ),
      }));
    } catch (err) {
      if (mounted.current) report(err);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <Modal title="Eigene Folienvorlagen" close={close}>
      <label className="field">
        Name oder Kategorie
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!all.length && (
        <p>
          Speichere eine Folie über ihr Kontextmenü als Vorlage. Deine Vorlagen
          stehen in allen Präsentationen dieser Bibliothek bereit.
        </p>
      )}
      {all
        .filter((e) =>
          (e.doc.name + " " + e.doc.template!.category)
            .toLocaleLowerCase()
            .includes(query.toLocaleLowerCase()),
        )
        .map((e) => (
          <section className="template-entry" key={e.doc.id}>
            <div>
              <small>{e.doc.template!.category || "Ohne Kategorie"}</small>
              <strong>{e.doc.name}</strong>
            </div>
            <button disabled={busy} onClick={() => act(e, "insert")}>
              Einfügen
            </button>
            <details>
              <summary>Verwalten</summary>
              <button disabled={busy} onClick={() => act(e, "rename")}>
                Name und Kategorie
              </button>
              <button disabled={busy} onClick={() => act(e, "update")}>
                Aus aktueller Folie aktualisieren
              </button>
              <button disabled={busy} onClick={() => act(e, "delete")}>
                Löschen
              </button>
            </details>
          </section>
        ))}
    </Modal>
  );
}
export const templateFields = (name: string, category = "") => [
  { name: "name", label: "Vorlagenname", initial: name },
  {
    name: "category",
    label: "Kategorie (optional)",
    initial: category,
    optional: true,
  },
];
