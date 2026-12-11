const fs = require("node:fs");
const path = require("node:path");

// Only the separately packaged test variant may use these paths.
// Never derive the production material root or migrate production data here.
function privateDirectory(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.lstatSync(dir).isDirectory() || fs.realpathSync(dir) !== dir)
    throw Error("Der FolioTest-Ordner ist keine eigenständige lokale Ablage.");
  return dir;
}

function checkTestLibrary(root, requested) {
  if (requested !== root || !fs.lstatSync(root).isDirectory() ||
      fs.realpathSync(root) !== root)
    throw Error("FolioTest darf nur seine eigene Testbibliothek verwenden.");
  return root;
}

function configureTestProfile(app, variant) {
  if (variant !== "test") return null;
  const appData = fs.realpathSync(app.getPath("appData"));
  const root = privateDirectory(path.join(appData, "FolioTest-Profil"));
  const material = privateDirectory(path.join(root, "Materialbibliothek"));
  app.setName("FolioTest");
  app.setPath("userData", root);
  app.setPath("sessionData", root);
  return { root, material };
}

module.exports = { configureTestProfile, checkTestLibrary };
