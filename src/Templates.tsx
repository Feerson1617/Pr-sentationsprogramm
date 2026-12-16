import { useEffect, useRef, useState } from "react";
import { methodTemplate } from "./results";
import { uid, type Doc, type Entry, type Workspace } from "./model";
import { Modal, type Ask } from "./ui";
import { fullEntry } from "./storage";
import { makeTemplate } from "./slide-transfer";

export function Templates({
  w,
  methodsOnly,
  selection = [],
  source,
  slideId,
  ask,
  update,
  insert,
  close,
  report,
}: {
  methodsOnly?: boolean;
  selection?: string[];
  w: Workspace;
  source: Doc;
  slideId: string;
  ask: Ask;
  update: (fn: (w: Workspace) => Workspace) => void;
  insert: (doc: Doc, onSlide?: boolean) => void;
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
    .filter((e) => e.doc.template && (!methodsOnly || e.doc.template.method))
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        a.doc.template!.category.localeCompare(
          b.doc.template!.category,
          "de",
        ) ||
        a.doc.name.localeCompare(b.doc.name, "de"),
    );
  async function act(e: Entry, op: string) {
    if (busy) return;
    setBusy(true);
    try {
      if (op === "favorite") {
        update((w) => ({
          ...w,
          entries: w.entries.map((a) =>
            a.doc.id === e.doc.id ? { ...a, favorite: !a.favorite } : a,
          ),
        }));
        return;
      }
      if (op === "copy") {
        const doc = {
          ...(await fullEntry(e)).doc,
          id: uid(),
          name: e.doc.name + " – Kopie",
        };
        if (mounted.current)
          update((w) => ({
            ...w,
            entries: [
              ...w.entries,
              { doc, folder: e.folder, favorite: false, touched: Date.now() },
            ],
          }));
        return;
      }
      if (op === "insert" || op === "here") {
        const snapshot = (await fullEntry(e)).doc;
        if (mounted.current) insert(snapshot, op === "here");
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
            e.doc.template?.method
              ? e.doc.name +
                  " aus " +
                  (selection.length ? "der Auswahl" : "der Folie") +
                  (e.doc.template.method === "full"
                    ? " inklusive aller vorbereiteten Inhalte ersetzen?"
                    : " ohne Ergebnisse ersetzen?")
              : e.doc.name +
                  " durch die aktuelle Folie „" +
                  source.slides.find((s) => s.id === slideId)!.name +
                  "“ ersetzen? Eingefügte Kopien bleiben unverändert.",
          ))
        )
          return;
        next = {
          ...(e.doc.template?.method
            ? methodTemplate(
                source,
                source.slides.find((s) => s.id === slideId)!,
                selection,
                e.doc.name,
                e.doc.template.method,
              )
            : makeTemplate(
                source,
                slideId,
                e.doc.name,
                e.doc.template!.category,
              )),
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
          template: {
            ...e.doc.template,
            category: result.category.trim().slice(0, 120),
          },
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
    <Modal
      title={methodsOnly ? "Eigene Methoden" : "Eigene Folienvorlagen"}
      close={close}
    >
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
          Speichere eine Methode oder Folie über ihr Kontextmenü als Vorlage.
          Deine Vorlagen stehen in allen Präsentationen dieser Bibliothek
          bereit.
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
              <small>
                {e.doc.template!.category || "Ohne Kategorie"}
                {e.doc.template?.method &&
                  (e.doc.template.method === "style"
                    ? " · Gestaltung"
                    : " · Mit Inhalten")}
              </small>
              <strong>{e.doc.name}</strong>
            </div>
            <div className="template-insert">
              <button
                disabled={busy}
                title="Bevorzugte Vorlage"
                aria-pressed={e.favorite}
                onClick={() => act(e, "favorite")}
              >
                {e.favorite ? "★" : "☆"}
              </button>
              {e.doc.template?.method && (
                <button disabled={busy} onClick={() => act(e, "here")}>
                  Hier
                </button>
              )}
              <button disabled={busy} onClick={() => act(e, "insert")}>
                {e.doc.template?.method ? "Neue Folie" : "Einfügen"}
              </button>
            </div>
            <details>
              <summary>Verwalten</summary>
              <button disabled={busy} onClick={() => act(e, "copy")}>
                Duplizieren
              </button>
              <button disabled={busy} onClick={() => act(e, "rename")}>
                Name und Kategorie
              </button>
              <button disabled={busy} onClick={() => act(e, "update")}>
                {e.doc.template?.method && selection.length
                  ? "Aus Auswahl aktualisieren"
                  : "Aus aktueller Folie aktualisieren"}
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
