// The normal application profile never needs to be opened or migrated by this installer.
import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  mkdir,
  readdir,
  copyFile,
  rm,
  access,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
if (process.platform !== "darwin")
  throw Error("Für diesen Abschluss ist macOS erforderlich.");
const release = resolve("release"),
  name = "Folio-darwin-arm64";
await mkdir(release, { recursive: true });
const stage = await mkdtemp(join(release, ".entwicklung-")),
  pack = join(stage, name),
  app = join(pack, "Folio.app"),
  fixed = join(release, name);
let done = false;
try {
  const env = { ...process.env, FOLIO_PACKAGE_OUT: stage };
  if (!env.FOLIO_ELECTRON_ZIPS) {
    const cache = join(homedir(), "Library/Caches/electron"),
      version = JSON.parse(
        await (
          await import("node:fs/promises")
        ).readFile("node_modules/electron/package.json", "utf8"),
      ).version;
    for (const entry of await readdir(cache).catch(() => [])) {
      const dir = join(cache, entry);
      if (
        await access(
          join(dir, "electron-v" + version + "-darwin-arm64.zip"),
        ).then(
          () => true,
          () => false,
        )
      ) {
        env.FOLIO_ELECTRON_ZIPS = dir;
        break;
      }
    }
  }
  execFileSync(process.execPath, ["scripts/package-mac.mjs"], {
    env,
    stdio: "inherit",
  });
  execFileSync("codesign", ["--verify", "--deep", "--strict", app], {
    stdio: "inherit",
  });
  execFileSync("lipo", [
    "-verify_arch",
    "arm64",
    join(app, "Contents/MacOS/Folio"),
  ]);
  await mkdir(fixed, { recursive: true });
  for (const entry of await readdir(pack, { withFileTypes: true }))
    if (entry.isFile())
      await copyFile(join(pack, entry.name), join(fixed, entry.name));
  execFileSync(
    "swift",
    [
      "scripts/install-development.swift",
      app,
      join(fixed, "Folio.app"),
      join(homedir(), "Desktop", "Folio – Entwicklung"),
    ],
    { stdio: "inherit" },
  );
  done = true;
} finally {
  if (done) await rm(stage, { recursive: true, force: true });
  else console.error("Bereitstellungsverzeichnis zur Diagnose erhalten", stage);
}
