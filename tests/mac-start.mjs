// LaunchServices smoke test with a disposable user profile and library.
import { spawn, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
if (process.platform !== "darwin") throw Error("macOS erforderlich.");
const path = resolve(process.argv[2] ?? "release/Folio-darwin-arm64/Folio.app"),
  profile = await mkdtemp(join(tmpdir(), "folio-launch-")),
  docs = join(profile, "Dokumente");
await mkdir(docs);
await writeFile(join(profile, "material.json"), JSON.stringify({ root: docs }));
const child = spawn(
  "/usr/bin/open",
  [
    "-n",
    "-W",
    "-a",
    path,
    "--env",
    "FOLIO_TEST_DOCUMENTS=" + docs,
    "--args",
    "--user-data-dir=" + profile,
    "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0",
  ],
  { stdio: "inherit" },
);
let browser;
const ended = new Promise((ok) => child.on("exit", ok));
try {
  let port;
  for (let i = 0; i < 200 && !port; i++) {
    port = await readFile(join(profile, "DevToolsActivePort"), "utf8").then(
      (s) => Number(s.split("\n")[0]),
      () => null,
    );
    if (!port) await new Promise((ok) => setTimeout(ok, 100));
  }
  assert.ok(port, "Folio.app hat keinen lokalen Diagnoseport geöffnet.");
  browser = await chromium.connectOverCDP("http://127.0.0.1:" + port);
  const page = browser.contexts()[0].pages()[0];
  await page.locator(".paper").waitFor();
  await page.getByRole("button", { name: "Live präsentieren" }).click();
  await page.locator(".studio.live").waitFor();
  assert.ok(await page.evaluate(() => window.folioFlushForClose()));
  console.log(
    "PASS macOS LaunchServices startet Folio.app mit isoliertem Profil. Folie sichtbar, Live gestartet und Sitzung gespeichert.",
  );
  const cdp = await browser.newBrowserCDPSession();
  const info = await cdp.send("SystemInfo.getProcessInfo");
  const pid = info.processInfo.find((p) => p.type === "browser")?.id;
  assert.ok(pid > 1);
  if (process.env.FOLIO_ICON_PROOF) {
    execFileSync(
      "swift",
      ["tests/mac-icon.swift", path, String(pid), process.env.FOLIO_ICON_PROOF],
      { stdio: "inherit" },
    );
  }
  await page.close();
  process.kill(pid, "SIGTERM");
  await ended;
} finally {
  await browser?.close().catch(() => {});
  if (child.exitCode === null) child.kill();
  await rm(profile, { recursive: true, force: true });
}
