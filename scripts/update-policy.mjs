import { join } from "node:path";

export const channels = Object.freeze({
  test: Object.freeze({ ref: "test/folio", name: "FolioTest", id: "de.folio.unterricht.test", alias: "FolioTest" }),
  release: Object.freeze({ ref: "freigabe/folio", name: "Folio", id: "de.folio.unterricht", alias: "Folio – Entwicklung" }),
});

export function sourceCommit(value) {
  if (!/^[0-9a-f]{40}$/.test(value ?? "")) throw Error("Keine eindeutige Git-Commit-Kennung.");
  return value;
}

export function checkOrigin(value) {
  if (!/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Feerson1617\/Pr-sentationsprogramm(?:\.git)?$/i.test(value))
    throw Error("Origin ist nicht das vereinbarte Folio-Repository.");
}

export function targetFor(repo, channel) {
  const c = Object.hasOwn(channels, channel) && channels[channel];
  if (!c) throw Error("Unbekannter Aktualisierungskanal.");
  return join(repo, "release", c.name + "-darwin-arm64", c.name + ".app");
}

export function assertApproval(approved, tested, confirmed) {
  sourceCommit(approved);
  sourceCommit(tested);
  if (approved !== tested) throw Error("Die Freigabe passt nicht zur installierten FolioTest-Version.");
  if (!confirmed) throw Error("Freigabe nicht bestätigt.");
  return approved;
}
