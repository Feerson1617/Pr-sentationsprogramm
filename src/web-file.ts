import { openBoundedZip } from "./bounded-zip";
import { mysteryCrc32 } from "./mystery-format";
import { type Doc, type Workspace, blank } from "./model";
import { verifiedDoc } from "./validation";
import { pilotMedia, lifecycle } from "./scorm";

// Only the separate launch package opts in. A URL parameter may never
// change the persistence policy of the Mac application or regular browser.
export const webTrial = () =>
  typeof window !== "undefined" &&
  typeof document !== "undefined" &&
  !window.folioDesktop &&
  !!document.querySelector('meta[name="folio-web-test"]');
const encoder = new TextEncoder();
const decode = new TextDecoder("utf-8", { fatal: true });
const files = new Map<string, Uint8Array>();
const manifests = new Map<string, Map<string, string>>();
const maxFile = 35_000_000,
  maxEntry = 24_000_000,
  maxSession = 80_000_000;
const full = () =>
  Error(
    "Die Datei ist für den Webtest zu groß. Bitte eine kleinere Präsentation verwenden.",
  );
const bad = () =>
  Error(
    "Die Folio-Datei ist beschädigt oder enthält unvollständige Medien. Bitte das vollständige Projekt vom Mac exportieren.",
  );
const digestPattern = /^[0-9a-f]{64}$/;
export function webWorkspace(): Workspace {
  try {
    lifecycle();
  } catch {
    /* No LMS data is required for a standalone session. */
  }
  const doc = blank("Neue Präsentation");
  return {
    version: 1,
    active: doc.id,
    entries: [{ doc, folder: "", favorite: false, touched: Date.now() }],
    folders: [],
    live: null,
  };
}
async function digest(bytes: Uint8Array) {
  const d = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(d), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
function manifest(data: Uint8Array) {
  const m = JSON.parse(decode.decode(data));
  if (
    m?.version !== 1 ||
    !Array.isArray(m.files) ||
    !m.files.length ||
    m.files.length > 1200
  )
    throw bad();
  const refs = new Map<string, string>(),
    seen = new Set<string>();
  for (const pair of m.files) {
    if (!Array.isArray(pair) || pair.length !== 2) throw bad();
    const [path, id] = pair;
    if (
      typeof path !== "string" ||
      path.normalize() !== path ||
      /[\\:\x00-\x1f\x7f]/.test(path) ||
      path.split("/").some((part) => !part || part === "." || part === "..") ||
      seen.has(path.toLowerCase()) ||
      typeof id !== "string" ||
      !digestPattern.test(id)
    )
      throw bad();
    seen.add(path.toLowerCase());
    refs.set(path, id);
  }
  return refs;
}
function resources(
  doc: Doc,
  pool: Map<string, Uint8Array>,
  manifestPool: typeof manifests,
) {
  const used = new Map<string, Uint8Array>();
  const media = new Map<string, { data: Uint8Array; type: string }>();
  for (const slide of doc.slides)
    for (const state of [slide, ...(slide.states ?? [])])
      for (const it of state.items) {
        if (!["app", "audio", "video"].includes(it.kind)) continue;
        if (!it.app) throw bad();
        const { rev, entry } = it.app,
          m = manifestPool.get(rev);
        if (!m?.has(entry)) throw bad();
        if (!used.has("revisions/" + rev)) {
          used.set("revisions/" + rev, pool.get("revisions/" + rev)!);
          for (const id of m.values()) {
            const data = pool.get("blobs/" + id);
            if (!data) throw bad();
            used.set("blobs/" + id, data);
          }
        }
        // Never execute packaged scripts or inject their HTML. Only single-file
        // audio and video revisions qualify for the existing media component.
        if (it.kind !== "app" && m.size === 1) {
          const ext = entry.split(".").pop()?.toLowerCase();
          const type =
            it.kind === "audio"
              ? (
                  {
                    wav: "audio/wav",
                    mp3: "audio/mpeg",
                    m4a: "audio/mp4",
                    aac: "audio/aac",
                    ogg: "audio/ogg",
                  } as Record<string, string>
                )[ext!]
              : (
                  {
                    mp4: "video/mp4",
                    m4v: "video/mp4",
                    mov: "video/quicktime",
                    webm: "video/webm",
                  } as Record<string, string>
                )[ext!];
          if (type)
            media.set(rev, { data: pool.get("blobs/" + m.get(entry))!, type });
        }
      }
  return { used, media };
}
export async function readWebFile(file: File) {
  if (file.size > maxFile) throw full();
  if (!crypto.subtle)
    throw Error(
      "Zum Prüfen von Dateien bitte einen sicheren Browserkontext verwenden.",
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pool = new Map<string, Uint8Array>(),
    pending: typeof manifests = new Map();
  let json = bytes;
  try {
    if (bytes[0] === 80 && bytes[1] === 75) {
      const zip = openBoundedZip(bytes);
      json = new Uint8Array(await zip.read("project.json"));
      for (const name of zip.names) {
        if (name === "project.json") continue;
        if (!/^(revisions|blobs)\/[0-9a-f]{64}$/.test(name)) throw bad();
        const value = await zip.read(name),
          key = name.split("/")[1];
        if ((await digest(value)) !== key) throw bad();
        if (name.startsWith("revisions/")) pending.set(key, manifest(value));
        pool.set(name, value);
      }
    }
    const doc = await verifiedDoc(JSON.parse(decode.decode(json)));
    const { used, media } = resources(doc, pool, pending);
    // Never complete an incomplete import using an older open document.
    if (used.size !== pool.size) throw bad();
    const total =
      [...files.values()].reduce((s, b) => s + b.length, 0) +
      [...used].reduce((s, [k, b]) => s + (files.has(k) ? 0 : b.length), 0);
    if (
      total > maxSession ||
      (used.size && estimatedSize(json, used) > maxFile)
    )
      throw full();
    for (const [key, value] of used) files.set(key, value);
    for (const [key, value] of pending) manifests.set(key, value);
    for (const [rev, { data, type }] of media)
      if (!pilotMedia.has(rev))
        pilotMedia.set(
          rev,
          URL.createObjectURL(new Blob([new Uint8Array(data)], { type })),
        );
    return doc;
  } catch (e) {
    if (e instanceof Error && e.message === full().message) throw e;
    throw bad();
  }
}

// Include both ZIP headers, ASCII names, and the 22-byte closing record.
// A compressed input must fit back into an uncompressed web download.
function estimatedSize(doc: Uint8Array, used: Map<string, Uint8Array>) {
  let total = 22 + 76 + 2 * "project.json".length + doc.byteLength;
  for (const [path, bytes] of used)
    total += 76 + 2 * path.length + bytes.byteLength;
  return total;
}
// Minimal ZIP32 store writer, with only ASCII digest paths. No filesystem
// extraction, recompression or rewriting of application/media bytes.
function storeZip(parts: Map<string, Uint8Array>) {
  if (parts.size > 1200) throw full();
  const body: BlobPart[] = [],
    central: BlobPart[] = [];
  let offset = 0,
    dir = 0;
  for (const [path, data] of parts) {
    const name = encoder.encode(path);
    if (
      data.length > maxEntry ||
      offset + dir + data.length + 2 * name.length + 98 > maxFile
    )
      throw full();
    const local = new DataView(new ArrayBuffer(30)),
      header = new DataView(new ArrayBuffer(46));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, mysteryCrc32(data), true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    header.setUint32(0, 0x02014b50, true);
    header.setUint16(4, 20, true);
    new Uint8Array(header.buffer).set(new Uint8Array(local.buffer, 4, 26), 6);
    header.setUint32(42, offset, true);
    body.push(local.buffer, name, new Uint8Array(data));
    central.push(header.buffer, name);
    offset += 30 + name.length + data.length;
    dir += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, parts.size, true);
  end.setUint16(10, parts.size, true);
  end.setUint32(12, dir, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...central, end.buffer], {
    type: "application/octet-stream",
  });
}
export function webExport(doc: Doc) {
  const { used } = resources(doc, files, manifests);
  const bytes = encoder.encode(JSON.stringify(doc));
  if (bytes.length > maxFile) throw full();
  if (!used.size)
    return new Blob([bytes], { type: "application/octet-stream" });
  return storeZip(new Map([["project.json", bytes], ...used]));
}
