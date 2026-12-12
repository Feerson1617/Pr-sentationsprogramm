import { useEffect, useState } from "react";
import type { AppCard } from "./app-types";
import { Modal, type Ask } from "./ui";
async function thumbnail(file: File) {
  const image = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas"),
      ratio = Math.min(1, 256 / image.width, 180 / image.height);
    c.width = Math.max(1, Math.round(image.width * ratio));
    c.height = Math.max(1, Math.round(image.height * ratio));
    c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL("image/webp", 0.8);
  } finally {
    image.close();
  }
}
export function Applications({
  close,
  insert,
  ask,
  live,
}: {
  close: () => void;
  insert?: (card: AppCard, scope: string) => void;
  ask: Ask;
  live: boolean;
}) {
  const api = window.folioDesktop!.apps;
  const [cards, set] = useState<AppCard[]>([]),
    [error, fail] = useState(""),
    [scope, chooseScope] = useState("slide"),
    [search, filter] = useState(""),
    [working, busy] = useState(false),
    [editing, edit] = useState<AppCard | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const refresh = async () => {
    const result = await api.catalog();
    set(result.items);
    setIssues(result.issues);
  };
  useEffect(() => {
    void refresh().catch((e) => fail(String(e)));
  }, []);
  const run = async (fn: () => Promise<void>) => {
    busy(true);
    fail("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      fail(String(e));
    } finally {
      busy(false);
    }
  };
  async function add(type: "file" | "folder" | "zip", existing?: AppCard) {
    const imported = await api.choose(type);
    if (!imported) return;
    try {
      const values = await ask(
        existing ? "Neue Anwendungsrevision" : "Anwendung importieren",
        "Speichern",
        [
          {
            name: "name",
            label: "Name",
            initial: existing?.name ?? imported.name,
          },
          {
            name: "entry",
            label: "HTML-Einstiegspunkt",
            initial: imported.pages.includes(existing?.entry || "")
              ? existing!.entry
              : imported.pages[0],
            options: imported.pages.map((value) => ({ value, label: value })),
          },
          {
            name: "category",
            label: "Kategorie",
            optional: true,
            initial: existing?.category ?? "",
          },
        ],
      );
      if (!values) return;
      await api.card(
        {
          ...existing,
          id: existing?.id ?? crypto.randomUUID(),
          rev: imported.rev,
          name: values.name,
          entry: values.entry,
          category: values.category,
          favorite: existing?.favorite ?? false,
        },
        imported.token,
      );
      edit(null);
    } finally {
      await api.cancel(imported.token);
    }
  }
  async function remove(card: AppCard) {
    const names = await api.usage(card.id);
    if (
      await ask(
        "Anwendung aus der Bibliothek entfernen?",
        "Entfernen",
        [],
        names.length
          ? "Verwendet in " +
              names.join(", ") +
              ". Die verwendeten Revisionen bleiben verfügbar."
          : "Gesicherte Projektfassungen behalten ihre Ressourcen.",
      )
    ) {
      await api.remove(card.id, card.cardVersion);
      edit(null);
    }
  }
  return (
    <Modal title="Anwendungen" close={close} wide>
      <div className="application-library" aria-busy={working}>
        <input
          type="search"
          aria-label="Anwendungen suchen"
          placeholder="Name oder Kategorie suchen"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
        {insert && (
          <label>
            Einfügen{" "}
            <select
              aria-label="Einfügen"
              value={scope}
              onChange={(e) => chooseScope(e.target.value)}
            >
              <option value="slide">Auf dieser Folie</option>
              <option value="global">Auf allen Folien</option>
              {live && (
                <option value="temporary">
                  Nur für diese Unterrichtsstunde
                </option>
              )}
            </select>
          </label>
        )}
        <ul>
          {[...cards]
            .sort(
              (a, b) =>
                Number(b.favorite) - Number(a.favorite) ||
                a.name.localeCompare(b.name),
            )
            .filter((c) =>
              (c.name + " " + c.category)
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((card) => (
              <li key={card.cardVersion || card.id}>
                {card.preview && <img alt="" src={card.preview} />}
                <button
                  disabled={working}
                  onClick={() => (insert ? insert(card, scope) : edit(card))}
                >
                  {card.name}
                  {card.conflict && (
                    <small>
                      Parallelfassung · {card.cardVersion?.slice(0, 8)}
                    </small>
                  )}
                  {card.category && <small>{card.category}</small>}
                </button>
                <button
                  title={"Favorit " + card.name}
                  aria-label={"Favorit " + card.name}
                  aria-pressed={card.favorite}
                  onClick={() =>
                    void run(() =>
                      api.card({ ...card, favorite: !card.favorite }),
                    )
                  }
                >
                  {card.favorite ? "★" : "☆"}
                </button>
                <button
                  title={"Verwalten " + card.name}
                  aria-label={"Verwalten " + card.name}
                  onClick={() =>
                    edit(
                      editing?.cardVersion === card.cardVersion ? null : card,
                    )
                  }
                >
                  •••
                </button>
              </li>
            ))}
        </ul>
        <fieldset disabled={working}>
          <legend>
            {editing ? editing.name + " verwalten" : "Anwendung importieren"}
          </legend>
          {editing && (
            <>
              <button
                onClick={() =>
                  void run(async () => {
                    const v = await ask("Anwendung bearbeiten", "Speichern", [
                      { label: "Name", name: "name", initial: editing.name },
                      {
                        label: "Kategorie",
                        name: "category",
                        optional: true,
                        initial: editing.category,
                      },
                    ]);
                    if (v) {
                      await api.card({
                        ...editing,
                        name: v.name,
                        category: v.category,
                      });
                      edit(null);
                    }
                  })
                }
              >
                Name und Kategorie
              </button>
              <label className="button">
                Vorschaubild
                <input
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                      void run(async () => {
                        await api.card({
                          ...editing,
                          preview: await thumbnail(f),
                        });
                        edit(null);
                      });
                  }}
                />
              </label>
              {editing.conflict && (
                <button
                  onClick={() =>
                    void run(async () => {
                      if (
                        await ask(
                          "Parallelfassungen zusammenführen?",
                          "Diese Fassung verwenden",
                          [],
                          editing.name,
                        )
                      ) {
                        await api.card({ ...editing, resolveConflict: true });
                        edit(null);
                      }
                    })
                  }
                >
                  Diese Parallelfassung verwenden
                </button>
              )}
              <button onClick={() => void run(() => remove(editing))}>
                Entfernen
              </button>
            </>
          )}
          {(["file", "folder", "zip"] as const).map((kind, i) => (
            <button
              key={kind}
              onClick={() => void run(() => add(kind, editing ?? undefined))}
            >
              {editing ? "Aktualisieren · " : ""}
              {["HTML-Datei", "Projektordner", "ZIP-Paket"][i]}
            </button>
          ))}
        </fieldset>
        {issues.length > 0 && <p role="status">{issues.join(" · ")}</p>}
        {working && <p role="status">Ressourcen werden verarbeitet …</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
