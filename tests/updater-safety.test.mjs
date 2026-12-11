import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, realpathSync, symlinkSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import profile from "../desktop/test-profile.cjs";
import { channels, sourceCommit, checkOrigin, targetFor, assertApproval } from "../scripts/update-policy.mjs";
const sha = "a".repeat(40);
const other = "b".repeat(40);
test("Production does not access or modify any test-profile setting", () => {
  assert.equal(profile.configureTestProfile(new Proxy({}, { get(){ throw Error("Access forbidden"); } }), undefined), null);
});
test("Separate persistent test profile and material root; production files untouched", () => {
  const dir = mkdtempSync(join(tmpdir(), "folio-profile-"));
  try {
    const base = realpathSync(dir);
    const prod = join(base, "Folio");
    mkdirSync(prod);
    const sentinel = join(prod, "material.json");
    writeFileSync(sentinel, "original");
    const calls = {};
    const app = { getPath: key => { assert.equal(key, "appData"); return base; }, setName: name => { calls.name = name; }, setPath: (key, value) => { calls[key] = value; } };
    const a = profile.configureTestProfile(app, "test");
    assert.equal(a.root, join(base, "FolioTest-Profil"));
    assert.equal(a.material, join(a.root, "Materialbibliothek"));
    assert.deepEqual(calls, { name: "FolioTest", userData: a.root, sessionData: a.root });
    assert.equal(profile.checkTestLibrary(a.material, a.material), a.material);
    assert.throws(() => profile.checkTestLibrary(a.material, prod));
    assert.deepEqual(profile.configureTestProfile(app, "test"), a);
    assert.equal(readFileSync(sentinel, "utf8"), "original");
    rmSync(a.material, { recursive: true });
    symlinkSync(prod, a.material, "dir");
    assert.throws(() => profile.checkTestLibrary(a.material, a.material));
    assert.throws(() => profile.configureTestProfile(app, "test"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("A symlink test profile is rejected", () => {
  const dir = mkdtempSync(join(tmpdir(), "folio-link-"));
  try {
    const base = realpathSync(dir);
    mkdirSync(join(base, "Folio"));
    symlinkSync(join(base, "Folio"), join(base, "FolioTest-Profil"), "dir");
    assert.throws(() => profile.configureTestProfile({ getPath: () => base }, "test"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("Distinct channel paths, identities and branches", () => {
  assert.equal(targetFor("/repo", "test"), "/repo/release/FolioTest-darwin-arm64/FolioTest.app");
  assert.equal(targetFor("/repo", "release"), "/repo/release/Folio-darwin-arm64/Folio.app");
  assert.notEqual(channels.test.id, channels.release.id);
  assert.notEqual(channels.test.alias, channels.release.alias);
  assert.equal(channels.release.ref, "freigabe/folio");
  for (const v of ["main", "__proto__", "constructor", "", undefined]) assert.throws(() => targetFor("/repo", v));
});
test("Release requires identical valid commit and explicit approval", () => {
  assert.equal(assertApproval(sha, sha, true), sha);
  for (const args of [[sha, other, true], [sha, sha, false], ["", "", true], ["main", "main", true], [sha.slice(0, 8), sha.slice(0, 8), true]]) assert.throws(() => assertApproval(...args));
  assert.equal(sourceCommit(sha), sha);
});
test("Only the intended origin is accepted", () => {
  for (const url of ["https://github.com/Feerson1617/Pr-sentationsprogramm.git", "git@github.com:Feerson1617/Pr-sentationsprogramm.git", "ssh://git@github.com/Feerson1617/Pr-sentationsprogramm"]) checkOrigin(url);
  for (const url of ["https://github.com/other/Pr-sentationsprogramm", "https://github.com.evil.example/Feerson1617/Pr-sentationsprogramm", "file:///tmp/repo", "https://github.com/Feerson1617/Pr-sentationsprogramm/extra"]) assert.throws(() => checkOrigin(url));
});
