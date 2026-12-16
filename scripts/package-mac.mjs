import { execFileSync } from "node:child_process";
import { packager } from "@electron/packager";
import { mkdtemp, cp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const variant = process.argv[2] === "--test" ? "test" : "release";
if (process.argv.length > 3 || (process.argv[2] && process.argv[2] !== "--test"))
  throw Error("Unbekannte Build-Variante.");
const appName = variant === "test" ? "FolioTest" : "Folio";
const bundleId = variant === "test" ? "de.folio.unterricht.test" : "de.folio.unterricht";
const sourceCommit = process.env.FOLIO_SOURCE_COMMIT;
if (sourceCommit && !/^[0-9a-f]{40}$/.test(sourceCommit))
  throw Error("Ungültige Quellcommit-Kennung.");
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
      name: variant === "test" ? "folio-unterricht-test" : pkg.name,
      version: pkg.version,
      productName: appName,
      ...(variant === "test" ? { folioVariant: "test" } : {}),
      main: pkg.main,
    }),
  );
  const electron = JSON.parse(
    await readFile("node_modules/electron/package.json", "utf8"),
  );
  const imageHelper = join(stage, "folio-mac-image");
  const helpers = [imageHelper];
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
    const publication = join(stage, "folio-publication");
    execFileSync("swiftc", ["-O", "-target", "arm64-apple-macos12.0", "desktop/mac-publication.swift", "-o", publication], {stdio:"inherit"});
    helpers.push(publication);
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
    name: appName,
    platform: "darwin",
    arch: "arm64",
    icon: "artwork/Folio.icns",
    electronVersion: electron.version,
    electronZipDir: process.env.FOLIO_ELECTRON_ZIPS,
    extraResource: helpers,
    ignore: /^\/folio-(?:mac-image|publication)$/,
    appVersion: pkg.version.split("-")[0],
    buildVersion: pkg.version.replace("-rc.", "."),
    extendInfo: {
      FolioCandidateVersion: pkg.version,
      ...(variant === "release" ? {
        CFBundleDocumentTypes: [{
          CFBundleTypeName: "Folio-Präsentation", CFBundleTypeRole: "Editor",
          LSHandlerRank: "Alternate", LSItemContentTypes: ["de.folio.unterricht.project"],
        }],
        UTExportedTypeDeclarations: [{
          UTTypeIdentifier: "de.folio.unterricht.project", UTTypeDescription: "Folio-Präsentation",
          UTTypeConformsTo: ["public.data"], UTTypeTagSpecification: {"public.filename-extension": ["folio"]},
        }],
      } : {}),
      ...(sourceCommit ? { FolioSourceCommit: sourceCommit } : {}),
      FolioBuildVariant: variant,
      NSMicrophoneUsageDescription:
        "Folio verwendet das Mikrofon nur mit deiner Freigabe für eine laufende Unterrichtsanwendung.",
      NSCameraUseContinuityCameraDeviceType: true,
      NSCameraUsageDescription:
        "Folio verwendet die Kamera mit deiner Freigabe für die Dokumentenkamera oder eine laufende Unterrichtsanwendung.",
    },
    appBundleId: bundleId,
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
    execFileSync(process.env.RCODESIGN, ["sign", join(out, appName + ".app")], {
      stdio: "inherit",
    });
  console.log(out);
} finally {
  await rm(stage, { recursive: true, force: true });
}
