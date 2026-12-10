const fs = require("node:fs/promises"),
  { join } = require("node:path"),
  { atomic, hash, optional } = require("./library.cjs");
const filename = ".folio-sammlung.json",
  folder = ".folio-bilder",
  empty = () => ({ version: 1, colors: [], images: [] }),
  id = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v),
  color = (v) => typeof v === "string" && /^#[a-f0-9]{6}$/.test(v),
  name = (v) =>
    String(v || "Bild")
      .trim()
      .slice(0, 160) || "Bild";
const mime = /^data:image\/(png|jpeg|webp|svg\+xml);base64,/;
async function ordinary(root, p) {
  await require("./app-resources.cjs").ordinary(root, p);
}
async function read(root) {
  const path = join(root, filename);
  try {
    await fs.lstat(path);
  } catch (e) {
    if (e.code === "ENOENT") return empty();
    throw e;
  }
  await ordinary(root, path);
  const s = JSON.parse(await fs.readFile(path, "utf8"));
  if (
    s.version !== 1 ||
    !Array.isArray(s.colors) ||
    !s.colors.every(color) ||
    !Array.isArray(s.images) ||
    !s.images.every(
      (i) =>
        id(i.id) &&
        typeof i.name === "string" &&
        Number.isFinite(i.used) &&
        /^data:image\/png;base64,/.test(i.thumb) &&
        i.w > 0 &&
        i.h > 0,
    )
  )
    throw Error("Bildsammlung oder Farbpalette ist beschädigt.");
  return s;
}
function key(src) {
  if (typeof src !== "string" || !mime.test(src))
    throw Error("Unbekanntes Bildformat.");
  return hash(Buffer.from(src.slice(src.indexOf(",") + 1), "base64"));
}
async function asset(root, k) {
  if (!id(k)) throw Error("Ungültiges Bild.");
  const path = join(root, folder, k);
  await ordinary(root, path);
  const src = await fs.readFile(path, "utf8");
  if (key(src) !== k) throw Error("Bildprüfsumme stimmt nicht.");
  return src;
}
async function command(root, action, p = {}) {
  const s = await read(root);
  if (action === "list") return s;
  const i = s.images.find((i) => i.id === p.id);
  if (action === "source") {
    if (!i) throw Error("Bild nicht mehr in der Sammlung.");
    return asset(root, i.id);
  }
  if (action === "color" || action === "uncolor") {
    const c = String(p.color).toLowerCase();
    if (!color(c)) throw Error("Ungültige Farbe.");
    if (action === "color" && s.colors[0] === c) return s;
    s.colors = s.colors.filter((v) => v !== c);
    if (action === "color") s.colors.unshift(c);
  } else if (action === "add") {
    const k = key(p.src);
    if (s.images.some((i) => i.id === k)) return s;
    if (
      !/^data:image\/png;base64,/.test(p.thumb) ||
      p.thumb.length > 200000 ||
      ![p.w, p.h].every((v) => Number.isFinite(v) && v > 0)
    )
      throw Error("Miniatur nicht lesbar.");
    await atomic(join(root, folder), k, p.src);
    s.images.push({
      id: k,
      name: name(p.name),
      w: p.w,
      h: p.h,
      thumb: p.thumb,
      used: 0,
    });
  } else if (!i) throw Error("Bild nicht mehr in der Sammlung.");
  else if (action === "rename") i.name = name(p.name);
  else if (action === "use")
    i.used = Math.max(Date.now(), ...s.images.map((x) => x.used + 1));
  else if (action === "remove")
    s.images = s.images.filter((img) => img.id !== i.id);
  else throw Error("Unbekannte Sammlungsaktion.");
  s.images.sort((a, b) => b.used - a.used);
  await atomic(root, filename, JSON.stringify(s));
  if (action === "remove")
    await fs.unlink(join(root, folder, i.id)).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
  return s;
}
async function copy(root, destination) {
  const s = await read(root);
  if (!s.colors.length && !s.images.length) return null;
  for (const i of s.images) {
    const src = await asset(root, i.id);
    if (destination) {
      await atomic(join(destination, folder), i.id, src);
      await asset(destination, i.id);
    }
  }
  const raw = JSON.stringify(s);
  if (destination) {
    await atomic(destination, filename, raw);
    if (JSON.stringify(await read(destination)) !== raw)
      throw Error("Sammlung nicht vollständig gesichert.");
  }
  return hash(raw);
}
module.exports = { command, copy };
