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
  // Stage the platform-independent ZIP and MIME readers with their exact locked dependencies.
  const copied = new Set();
  async function vendor(name) {
    if (copied.has(name)) return;
    copied.add(name);
    const dir = join("node_modules", name),
      metadata = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
    await cp(dir, join(stage, dir), { recursive: true });
    for (const dependency of Object.keys(metadata.dependencies ?? {}))
      await vendor(dependency);
  }
  for (const name of ["yauzl", "yazl", "mime-types"]) await vendor(name);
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
  const imageHelper = join(stage, "folio-mac-image");
  if (process.platform === "darwin") {
    execFileSync(
      "swiftc",
      [
        "-O",
        "-target",
        "arm64-apple-macos12.0",
        "desktop/mac-image.swift",
        "-o",
        imageHelper,
      ],
      { stdio: "inherit" },
    );
  } else if (process.env.FOLIO_MAC_IMAGE_HELPER) {
    await cp(process.env.FOLIO_MAC_IMAGE_HELPER, imageHelper);
  } else {
    throw Error(
      "Für den macOS-Build wird der auf einem Mac kompilierte Bilddecoder benötigt.",
    );
  }
  const [out] = await packager({
    dir: stage,
    out: process.env.FOLIO_PACKAGE_OUT || "release",
    name: "Folio",
    platform: "darwin",
    arch: "arm64",
    icon: "artwork/Folio.icns",
    electronVersion: electron.version,
    electronZipDir: process.env.FOLIO_ELECTRON_ZIPS,
    extraResource: [imageHelper],
    ignore: /^\/folio-mac-image$/,
    extendInfo: {
      NSMicrophoneUsageDescription:
        "Folio verwendet das Mikrofon nur mit deiner Freigabe für eine laufende Unterrichtsanwendung.",
      NSCameraUseContinuityCameraDeviceType: true,
      NSCameraUsageDescription:
        "Folio verwendet die Kamera mit deiner Freigabe für die Dokumentenkamera oder eine laufende Unterrichtsanwendung.",
    },
    appBundleId: "de.folio.unterricht",
    asar: true,
    overwrite: true,
    prune: false,
    ...(process.platform === "darwin"
      ? {
          osxSign: {
            identity: "-",
            identityValidation: false,
            // Ad-hoc development builds have no Team ID for library validation.
            optionsForFile: () => ({ hardenedRuntime: false }),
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
