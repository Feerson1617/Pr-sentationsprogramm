import { execFileSync } from "node:child_process";
import { packager } from "@electron/packager";
import { mkdtemp, cp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const stage = await mkdtemp(join(tmpdir(), "folio-package-"));
try {
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  for (const path of ["desktop", "dist"])
    await cp(path, join(stage, path), { recursive: true });
  await writeFile(
    join(stage, "package.json"),
    JSON.stringify({
      name: pkg.name,
      version: pkg.version,
      productName: pkg.productName,
      main: pkg.main,
    }),
  );
  const electron = JSON.parse(
    await readFile("node_modules/electron/package.json", "utf8"),
  );
  const [out] = await packager({
    dir: stage,
    out: "release",
    name: "Folio",
    platform: "darwin",
    arch: "arm64",
    electronVersion: electron.version,
    electronZipDir: process.env.FOLIO_ELECTRON_ZIPS,
    appBundleId: "de.folio.unterricht",
    asar: true,
    overwrite: true,
    prune: false,
    ...(process.platform === "darwin"
      ? {
          osxSign: {
            identity: "-",
            identityValidation: false,
            continueOnError: false,
          },
        }
      : {}),
  });
  if (process.platform !== "darwin" && process.env.RCODESIGN)
    execFileSync(process.env.RCODESIGN, ["sign", join(out, "Folio.app")], {
      stdio: "inherit",
    });
  console.log(out);
} finally {
  await rm(stage, { recursive: true, force: true });
}
