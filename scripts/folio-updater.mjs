import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { channels, sourceCommit, checkOrigin, targetFor, assertApproval } from "./update-policy.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const support = join(homedir(), "Library", "Application Support", "Folio-Aktualisierung");
const configPath = join(support, "config.json");
const desktop = join(homedir(), "Desktop");
const marker = "# Folio-Aktualisierung v1";
const quote = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { stdio: "inherit", ...options });
const read = (cmd, args, options = {}) => execFileSync(cmd, args, { encoding: "utf8", ...options }).trim();
const git = (repo, ...args) => read("git", ["-C", repo, ...args]);
const plist = (bundle, key) => read("/usr/libexec/PlistBuddy", ["-c", "Print :" + key, join(bundle, "Contents", "Info.plist")]);
const present = async (p) => fs.lstat(p).then(() => true, e => {
  if (e.code === "ENOENT") return false;
  throw e;
});
function verifyBundle(app, channel, sha) {
  const c = channels[channel];
  if (plist(app, "CFBundleIdentifier") !== c.id ||
      plist(app, "FolioBuildVariant") !== channel ||
      plist(app, "FolioSourceCommit") !== sha)
    throw Error("Bundle-Identität oder Quellcommit stimmt nicht.");
  run("/usr/bin/codesign", ["--verify", "--deep", "--strict", app]);
  run("/usr/bin/lipo", ["-verify_arch", "arm64", join(app, "Contents", "MacOS", c.name)]);
}
async function setup(repoArg) {
  const repo = git(resolve(repoArg ?? process.cwd()), "rev-parse", "--show-toplevel");
  checkOrigin(git(repo, "remote", "get-url", "origin"));
  await fs.mkdir(support, { recursive: true, mode: 0o700 });
  if (await present(configPath)) {
    const old = JSON.parse(await fs.readFile(configPath, "utf8"));
    if (old.repo !== repo) throw Error("Aktualisierungswerkzeug gehört bereits zu einem anderen Checkout.");
  }
  const logs = join(support, "Protokolle");
  await fs.mkdir(logs, { recursive: true, mode: 0o700 });
  const commands = [
    ["FolioTest aktualisieren.command", "test"],
    ["Folio aktualisieren.command", "release"],
  ];
  for (const [name] of commands) {
    const path = join(desktop, name);
    if (await present(path)) {
      const st = await fs.lstat(path);
      if (!st.isFile() || !(await fs.readFile(path, "utf8")).startsWith("#!/bin/bash\n" + marker + "\n"))
        throw Error("Desktop-Datei ist bereits belegt: " + name);
    }
  }
  for (const name of ["folio-updater.mjs", "update-policy.mjs", "install-channel.swift"])
    if (join(here, name) !== join(support, name)) await fs.copyFile(join(here, name), join(support, name));
  await fs.writeFile(configPath, JSON.stringify({ repo, node: process.execPath }, null, 2), { mode: 0o600 });
  for (const [name, action] of commands) {
    const path = join(desktop, name);
    const script = "#!/bin/bash\n" + marker + "\nexport PATH=" + quote(dirname(process.execPath) + ":/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin") +
      "\nlog=$(/usr/bin/mktemp " + quote(join(logs, action + "-XXXXXXXX")) +
      ') || exit 1\nexec > >(/usr/bin/tee "$log") 2>&1\nprintf "Protokoll %s\\n" "$log"\n' +
      quote(process.execPath) + " " + quote(join(support, "folio-updater.mjs")) + " " + action +
      '\nstatus=$?\nprintf "\\nBeenden mit Enter (Status %s).\\n" "$status"\nread -r _\nexit "$status"\n';
    await fs.writeFile(path, script, { mode: 0o700 });
    await fs.chmod(path, 0o700);
  }
  console.log("Zwei Aktualisierungsaktionen auf dem Desktop eingerichtet. Keine App wurde ersetzt.");
}
async function update(channel) {
  const c = channels[channel];
  if (!c || !Object.hasOwn(channels, channel)) throw Error("Unbekannter Kanal.");
  const { repo } = JSON.parse(await fs.readFile(configPath, "utf8"));
  checkOrigin(git(repo, "remote", "get-url", "origin"));
  const lock = join(support, "update.lock");
  await fs.mkdir(lock);
  let stage, worktree, backup, installed = false;
  try {
    const localRef = "refs/folio-updater/" + channel;
    try {
      run("git", ["-C", repo, "fetch", "--no-tags", "origin", "refs/heads/" + c.ref + ":" + localRef]);
    } catch {
      throw Error("Kein erreichbarer " + (channel === "release" ? "freigegebener " : "aktueller Test-") + "Stand. Keine App verändert.");
    }
    const sha = sourceCommit(git(repo, "rev-parse", "--verify", localRef + "^{commit}"));
    console.log("Kanal:", channel, "\nQuellcommit:", sha);
    const target = targetFor(repo, channel);
    if (channel === "release") {
      const testApp = targetFor(repo, "test");
      const tested = sourceCommit(plist(testApp, "FolioSourceCommit"));
      verifyBundle(testApp, "test", tested);
      assertApproval(sha, tested, true);
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      let answer;
      try { answer = await rl.question("Diesen von dir getesteten Commit " + sha.slice(0, 8) + " als Folio installieren? FREIGEBEN eingeben: "); }
      finally { rl.close(); }
      assertApproval(sha, tested, answer === "FREIGEBEN");
    }
    const root = join(repo, "release");
    await fs.mkdir(root, { recursive: true });
    if ((await fs.realpath(root)) !== root)
      throw Error("Der Installationsordner ist ein symbolischer Link.");
    if (await present(target)) {
      const backups = join(root, "Folio-Rueckfall");
      try {
        await fs.mkdir(backups, { recursive: true });
      } catch (e) {
        if (["EEXIST", "ENOTDIR"].includes(e.code))
          throw Error("Der Rückfallordner ist belegt: " + backups);
        throw e;
      }
      if ((await fs.realpath(backups)) !== backups)
        throw Error("Der Rückfallordner ist ein symbolischer Link.");
      backup = await fs.mkdtemp(join(backups, c.name + "-"));
    }
    stage = await fs.mkdtemp(join(root, ".folio-update-"));
    worktree = join(stage, "quelle");
    run("git", ["-C", repo, "worktree", "add", "--detach", worktree, sha]);
    const env = { ...process.env, FOLIO_SOURCE_COMMIT: sha, FOLIO_PACKAGE_OUT: join(stage, "paket") };
    // Do not inherit a release/test helper or path override from another build.
    delete env.FOLIO_MAC_IMAGE_HELPER;
    delete env.FOLIO_ELECTRON_ZIPS;
    delete env.RCODESIGN;
    const opts = { cwd: worktree, env };
    run("npm", ["ci", "--prefer-offline", "--no-audit", "--no-fund"], opts);
    run("npm", ["run", "build"], opts);
    run("npm", ["test"], opts);
    run(process.execPath, ["--test", "tests/updater-safety.test.mjs"], opts);
    run(process.execPath, ["scripts/package-mac.mjs", ...(channel === "test" ? ["--test"] : [])], opts);
    const built = join(stage, "paket", c.name + "-darwin-arm64", c.name + ".app");
    verifyBundle(built, channel, sha);
    run("/usr/bin/swift", [
      join(here, "install-channel.swift"), built, target, join(desktop, c.alias),
      c.id, sha, backup ?? "",
    ]);
    installed = true;
    if (backup) console.log("Vorherige App gesichert:", backup);
    console.log("Installation abgeschlossen:", sha, target);
  } finally {
    try {
      if (worktree && await present(worktree))
        run("git", ["-C", repo, "worktree", "remove", "--force", worktree]);
      // Keep unsuccessful stages and any unarchived prior app for diagnosis.
      if (stage && installed && !(await present(join(stage, "paket", c.name + "-darwin-arm64", c.name + ".app"))))
        await fs.rm(stage, { recursive: true, force: true });
      else if (stage) console.log("Zwischenstand erhalten:", stage);
    } finally {
      try {
        if (!installed && backup) {
          // A failed attempt can leave an empty reservation, or a bundle that
          // was intentionally retained for recovery. Only remove the former.
          await fs.rmdir(backup).catch((e) => {
            if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(e.code)) throw e;
          });
        }
      } finally {
        await fs.rmdir(lock);
      }
    }
  }
}
try {
  if (process.platform !== "darwin" || process.arch !== "arm64")
    throw Error("Dieses Aktualisierungswerkzeug benötigt einen Apple-Silicon-Mac mit nativem Node.");
  const [action, repo] = process.argv.slice(2);
  if (action === "setup") await setup(repo);
  else await update(action);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
