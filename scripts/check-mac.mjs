// A native check owns precisely one temporary build directory and profile.
// Keep requested evidence outside this directory, never an installed app.
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
if (process.platform !== "darwin")
  throw Error("Für die native Prüfung ist macOS erforderlich.");
const temp = await realpath(await mkdtemp(join(tmpdir(), "folio-abnahme-")));
try {
  const bundle = join(temp, "Folio-darwin-arm64", "Folio.app"),
    home = join(temp, "home"),
    evidence = resolve(process.env.RUNNER_TEMP || "evidence/mac");
  await mkdir(join(home, "Library", "Application Support"), {
    recursive: true,
  });
  await mkdir(join(evidence, "folio-evidence"), { recursive: true });
  const env = {
    ...process.env,
    FOLIO_PACKAGE_OUT: temp,
    FOLIO_APP: bundle,
    RUNNER_TEMP: evidence,
  };
  if (
    !execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim()
  )
    env.FOLIO_SOURCE_COMMIT = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim();
  else delete env.FOLIO_SOURCE_COMMIT;
  const node = (...args) =>
    execFileSync(process.execPath, args, { env, stdio: "inherit" });
  node("scripts/package-mac.mjs");
  execFileSync("codesign", ["--verify", "--deep", "--strict", bundle]);
  Object.assign(env, {
    HOME: home,
    CFFIXED_USER_HOME: home,
    FOLIO_TEST_DOCUMENTS: join(home, "Dokumente"),
  });
  const scenarios = process.argv.slice(2);
  if (!scenarios.length)
    scenarios.push("Wertequadrat", "StatistikAnzeige", "Gesten");
  for (const name of scenarios) {
    if (name === "Gesten")
      node(
        "--import",
        "tsx",
        "tests/unterricht-gesten.mjs",
        bundle,
        join(evidence, "Gesten"),
      );
    else node("--import", "tsx", "tests/konsolidierung-native.mjs", name);
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
