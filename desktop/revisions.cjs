const { randomUUID, createHash } = require("node:crypto");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const isKey = (s) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const validId = (id) =>
  typeof id === "string" &&
  id.trim() &&
  !["__proto__", "prototype", "constructor"].includes(id);
function validEdge(e) {
  return (
    e &&
    isKey(e.key) &&
    validId(e.id) &&
    validId(e.branch) &&
    ["folder", "project"].includes(e.type) &&
    (e.parent == null || isKey(e.parent)) &&
    (e.revisionId == null || validId(e.revisionId))
  );
}
function identity(f) {
  return { type: f.type, id: f.id, branch: f.branch, revisionId: f.revisionId };
}
function proof(f) {
  const scope = f.parentScope;
  return hash(
    JSON.stringify([
      f.type,
      f.id,
      f.branch,
      f.revisionId,
      f.parent ?? null,
      scope
        ? [
            scope.type,
            scope.id,
            scope.branch,
            scope.revisionId,
            scope.proof ?? null,
          ]
        : null,
    ]),
  );
}
function parentIdentity(f) {
  return { ...identity(f), proof: proof(f) };
}
function edge(f) {
  return {
    ...identity(f),
    key: f.key,
    parent: f.parent,
    parentScope: f.parentScope,
  };
}
function related(child, parent) {
  const scope = child.parentScope;
  // 0.2.0 persisted edits of conflict copies under the exact projected ID.
  const legacyFork =
    child.legacy && child.id === hash(parent.id + " " + parent.key);
  return (
    child.type === parent.type &&
    (child.id === parent.id || legacyFork) &&
    (!scope ||
      (scope.type === parent.type &&
        scope.id === parent.id &&
        scope.branch === parent.branch &&
        scope.revisionId === parent.revisionId &&
        (!scope.proof || scope.proof === proof(parent))))
  );
}
function unpack(raw) {
  const value = JSON.parse(raw);
  if (!value || !validId(value.id) || ![1, 2].includes(value.version))
    throw Error("Unbekanntes Dateiformat");
  const { library, revision, ...doc } = value;
  const type = value.record === "folder" ? "folder" : "project";
  const {
    parent = null,
    branch = value.id,
    id: revisionId = null,
    parentScope = null,
  } = revision ?? {};
  if (
    (parent !== null && !isKey(parent)) ||
    !validId(branch) ||
    (revisionId !== null && !validId(revisionId)) ||
    (parentScope &&
      (!parent ||
        parentScope.type !== type ||
        parentScope.id !== value.id ||
        !validId(parentScope.branch)))
  )
    throw Error("Ungültige Revisionsidentität");
  const meta = {
    type,
    id: value.id,
    parent,
    revisionId,
    branch,
    parentScope,
    legacy: revision?.branch === undefined,
  };
  if (value.removed === true) {
    if (!parent || !revisionId) throw Error("Unvollständige Löschrevision");
    return { ...meta, removed: true };
  }
  if (type === "folder") {
    if (typeof value.name !== "string" || typeof value.parent !== "string")
      throw Error("Ungültiger Bibliotheksordner");
    return {
      ...meta,
      value: { id: value.id, name: value.name, parent: value.parent },
    };
  }
  if (
    library != null &&
    (typeof library !== "object" ||
      Array.isArray(library) ||
      (library.folder !== undefined && typeof library.folder !== "string") ||
      (library.favorite !== undefined &&
        typeof library.favorite !== "boolean") ||
      (library.touched !== undefined &&
        (!Number.isFinite(library.touched) ||
          library.touched < 0 ||
          library.touched > 8640000000000000)))
  )
    throw Error("Ungültige Bibliotheksdaten");
  return {
    ...meta,
    value: {
      doc,
      folder: library?.folder ?? "",
      favorite: library?.favorite ?? false,
      touched: library?.touched ?? 0,
    },
  };
}
function encode(type, id, value, parent, branch = id, parentScope = null) {
  const record =
    value == null
      ? { version: 2, removed: true }
      : type === "folder"
        ? { version: 2, ...value }
        : {
            ...value.doc,
            library: {
              folder: value.folder,
              favorite: value.favorite,
              touched: value.touched,
            },
          };
  if (type === "folder") record.record = "folder";
  return JSON.stringify({
    ...record,
    id,
    revision: { id: randomUUID(), parent: parent ?? null, branch, parentScope },
  });
}
function projectHeads(groups, pins, ancestry, gaps, issues) {
  const bases = new Map(),
    entries = [],
    folders = [];
  for (const [token, allHeads] of groups) {
    const known = [...pins.values()].filter((p) => p.token === token);
    const heads = allHeads.filter((f) => {
      const gap = gaps.get(f.key);
      if (
        !gap ||
        known.some((p) => p.key === f.key || ancestry.get(f.key)?.has(p.key))
      )
        return true;
      const earlier = allHeads.some(
        (g) =>
          g !== f &&
          !ancestry.get(g.key)?.has(gap) &&
          (!gaps.has(g.key) || known.some((p) => p.key === g.key)),
      );
      if (earlier)
        issues.push(
          "Zwischenrevision ausstehend · " + (f.value?.doc?.name ?? f.id),
        );
      return !earlier;
    });
    const views = new Map(),
      used = new Set();
    const bind = (view, f) => {
      views.set(f.key, view);
      used.add(view);
    };
    const migrateLegacy =
      heads.every((f) => f.legacy) &&
      ![...pins.values()].some((p) => p.token === token);
    const ordered = heads.sort((a, b) =>
      migrateLegacy
        ? a.key.localeCompare(b.key)
        : (a.revisionId || a.key).localeCompare(b.revisionId || b.key),
    );
    // Exact matches have priority over descendants. Previously assigned IDs
    // remain reserved even if their branch is temporarily absent or deleted.
    for (const [view, pin] of pins) {
      if (pin.token !== token) continue;
      const same = heads.find((f) => f.key === pin.key);
      if (same) bind(view, same);
    }
    for (const [view, pin] of pins) {
      if (pin.token !== token || used.has(view)) continue;
      const next = ordered.find(
        (f) => !views.has(f.key) && ancestry.get(f.key)?.has(pin.key),
      );
      if (next) bind(view, next);
    }
    for (const f of ordered) {
      if (!views.has(f.key)) {
        const validatedFork =
          f.branch === hash(f.id + " " + f.parent) ||
          [...(ancestry.get(f.key) ?? [])].some(
            (k) => f.branch === hash(f.id + " " + k),
          );
        const preferred = f.type + ":" + (validatedFork ? f.branch : f.id);
        let view = preferred;
        if (
          pins.has(view) ||
          used.has(view) ||
          (f.branch !== f.id && groups.has(view))
        )
          view = f.type + ":" + hash(f.id + " " + f.key);
        bind(view, f);
      }
      const view = views.get(f.key),
        id = view.slice(f.type.length + 1);
      pins.set(view, { token, key: f.key });
      if (f.removed) continue;
      bases.set(view, f);
      const suffix =
        id !== f.id &&
        !(f.value.doc?.name ?? f.value.name).endsWith(" – Konfliktfassung")
          ? " – Konfliktfassung"
          : "";
      const v =
        f.type === "folder"
          ? { ...f.value, id, name: f.value.name + suffix }
          : {
              ...f.value,
              doc: { ...f.value.doc, id, name: f.value.doc.name + suffix },
            };
      (f.type === "folder" ? folders : entries).push(v);
    }
    if (heads.length > 1 && heads.some((f) => !f.removed)) {
      const deletion = heads.some((f) => f.removed);
      issues.push(
        "Bearbeitungskonflikt · " +
          (heads.find((f) => !f.removed).value.doc?.name ?? token) +
          (deletion
            ? " · gleichzeitig gelöscht und bearbeitet. Bearbeitete Fassung erhalten."
            : " · alle Fassungen erhalten."),
      );
    }
  }
  return { bases, entries, folders };
}
module.exports = {
  hash,
  isKey,
  unpack,
  encode,
  edge,
  parentIdentity,
  validEdge,
  related,
  projectHeads,
};
