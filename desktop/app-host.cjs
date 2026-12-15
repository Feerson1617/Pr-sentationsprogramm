const { protocol, session, dialog } = require("electron");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const { constants } = require("node:fs");
const { Readable } = require("node:stream");

const widgetKeys = require("./widget-keys.cjs");
const mime = require("mime-types");
const {
  revision,
  verifiedFile,
  fileStamp,
  resourceName,
} = require("./app-resources.cjs");
const policy =
  "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'self' folio://studio";
function appHost(window, camera = () => false) {
  const sessions = new Map(),
    ses = session.defaultSession;
  const guest = (url) => {
    try {
      const u = new URL(url);
      return u.protocol === "folio-app:" ? sessions.get(u.hostname) : undefined;
    } catch {
      return undefined;
    }
  };
  protocol.handle("folio-app", async (req) => {
    try {
      const u = new URL(req.url),
        app = guest(req.url);
      if (!app || !["GET", "HEAD"].includes(req.method))
        return new Response(null, { status: 404 });
      const name = resourceName(decodeURIComponent(u.pathname.slice(1))),
        file = app.files.get(name) ?? app.files.get(app.base + name);
      if (!file) return new Response(null, { status: 404 });
      const headers = new Headers({
        "Content-Type": mime.lookup(name) || "application/octet-stream",
        "Content-Security-Policy": policy,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store",
        "Cross-Origin-Resource-Policy": app.media
          ? "cross-origin"
          : "same-origin",
        "Accept-Ranges": "bytes",
      });
      // Bind the stream to the inode verified when the instance started.
      const fd = await fs.open(
        file.path,
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      try {
        const st = await fd.stat({ bigint: true });
        if (fileStamp(st) !== file.stamp)
          throw Error("Ressource wurde verändert.");
        if (app.keyboard === name) {
          const content = await fd.readFile();
          await fd.close();
          const html = Buffer.concat([content, Buffer.from(widgetKeys.script)]);
          headers.set("Content-Length", String(html.length));
          return new Response(req.method === "HEAD" ? null : html, {headers});
        }
        const size = Number(st.size),
          range = req.headers.get("range");
        let start = 0,
          end = size - 1;
        if (range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!m || (!m[1] && !m[2])) {
            await fd.close();
            return new Response(null, { status: 416 });
          }
          start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
          end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
          if (start > end || start >= size) {
            await fd.close();
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": "bytes */" + size },
            });
          }
          headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
        }
        headers.set("Content-Length", String(end - start + 1));
        if (req.method === "HEAD" || !size) {
          await fd.close();
          return new Response(null, { headers, status: range ? 206 : 200 });
        }
        return new Response(
          Readable.toWeb(fd.createReadStream({ start, end })),
          { headers, status: range ? 206 : 200 },
        );
      } catch (e) {
        await fd.close();
        throw e;
      }
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  // This desktop product is offline. Apply the block to workers and redirects too.
  ses.webRequest.onBeforeRequest((d, cb) => {
    const u = new URL(d.url),
      initiator = d.initiator || d.frame?.origin || "";
    let cancel = ["http:", "https:", "ws:", "wss:", "ftp:"].includes(
      u.protocol,
    );
    if (
      initiator.startsWith("folio-app:") &&
      ["folio:", "file:", "folio-app:"].includes(u.protocol)
    )
      cancel =
        u.protocol !== "folio-app:" ||
        new URL(initiator).hostname !== u.hostname;
    if (guest(d.url)?.media && d.resourceType !== "media") cancel = true;
    cb({ cancel });
  });
  const granted = (url, types) => {
    const a = guest(url);
    return a && types.length && types.every((t) => a.allowed.has(t));
  };
  ses.setPermissionCheckHandler((wc, permission, origin, detail) =>
    permission === "fullscreen"
      ? origin.startsWith("folio://studio")
      : permission === "media" &&
        (((detail.mediaType === "video" ||
          detail.mediaType === "videoCapture") &&
          camera(wc, origin)) ||
          !!granted(origin, [
            detail.mediaType === "audioCapture"
              ? "audio"
              : detail.mediaType === "videoCapture"
                ? "video"
                : detail.mediaType,
          ])),
  );
  ses.setPermissionRequestHandler(async (wc, permission, cb, detail) => {
    if (permission === "fullscreen") {
      cb(detail.isMainFrame && wc === window()?.webContents);
      return;
    }
    const url = detail.requestingUrl,
      a = guest(url),
      types = detail.mediaTypes || [];
    if (
      permission === "media" &&
      detail.isMainFrame &&
      types.length === 1 &&
      types[0] === "video" &&
      camera(wc, url)
    ) {
      cb(true);
      return;
    }
    if (
      permission !== "media" ||
      wc !== window()?.webContents ||
      !a ||
      !types.length ||
      types.some((t) => !["audio", "video"].includes(t))
    ) {
      cb(false);
      return;
    }
    for (const type of types) {
      if (a.allowed.has(type)) continue;
      const cap = type === "audio" ? "Mikrofon" : "Kamera";
      const choice = await dialog.showMessageBox(window(), {
        type: "question",
        message: a.name + " möchte das " + cap + " verwenden.",
        detail:
          "Freigabe für diese laufende Anwendung. Ein Neustart widerruft sie.",
        buttons: ["Ablehnen", cap + " freigeben"],
        defaultId: 0,
        cancelId: 0,
      });
      if (choice.response !== 1 || guest(url) !== a) {
        cb(false);
        return;
      }
      a.allowed.add(type);
      window()?.webContents.send("apps-permissions", new URL(url).hostname, [
        ...a.allowed,
      ]);
    }
    cb(true);
  });
  const stop = async (key) => {
    if (!sessions.delete(key)) return;
    await ses.clearStorageData({ origin: "folio-app://" + key });
  };
  return {
    async start(root, ref, media = false) {
      const m = await revision(root, ref.rev),
        files = new Map(),
        paths = new Map();
      if (
        media &&
        (m.files.length !== 1 ||
          !/^clip\.(mp3|m4a|aac|wav|ogg|mp4|m4v|webm|mov)$/.test(ref.entry))
      )
        throw Error("Ungültige Medienreferenz.");
      for (const [name, d] of m.files) {
        if (!paths.has(d)) paths.set(d, await verifiedFile(root, d));
        files.set(name, paths.get(d));
      }
      if (!files.has(ref.entry) || (!media && !/\.html?$/i.test(ref.entry)))
        throw Error("HTML-Einstiegspunkt fehlt.");
      const token = randomUUID();
      const keyboard = !media && widgetKeys.supportsKeys(ref);
      sessions.set(token, {
        keyboard: keyboard ? ref.entry : null,
        media,
        files,
        base: ref.entry.slice(0, ref.entry.lastIndexOf("/") + 1),
        name: String(ref.name),
        allowed: new Set(),
      });
      return {
        token,
        keyboard,
        url:
          "folio-app://" +
          token +
          "/" +
          ref.entry.split("/").map(encodeURIComponent).join("/"),
      };
    },
    stop,
    clear: () => Promise.all([...sessions.keys()].map(stop)),
  };
}
module.exports = { appHost };
