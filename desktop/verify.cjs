const { randomUUID } = require("node:crypto");

// Use an independent reply channel: the serialized library operation is waiting
// for the same codecs and schema that will be used to open the result.
function rendererVerifier(getWindow, handle) {
  const pending = new Map();
  handle("library-verified", (token, result) => pending.get(token)?.(result));
  return (kind, value) =>
    new Promise((resolve, reject) => {
      const contents = getWindow().webContents,
        token = randomUUID();
      function finish(result) {
        pending.delete(token);
        contents.off("destroyed", interrupted);
        contents.off("render-process-gone", interrupted);
        contents.off("did-navigate", interrupted);
        if (result === true) resolve();
        else if (
          kind === "cover" &&
          result &&
          typeof result.preview === "string"
        )
          resolve(result.preview);
        else reject(result instanceof Error ? result : Error(String(result)));
      }
      function interrupted() {
        finish(
          Object.assign(Error("Projektprüfung wurde unterbrochen."), {
            code: "ECANCELED",
          }),
        );
      }
      pending.set(token, finish);
      contents.once("destroyed", interrupted);
      contents.once("render-process-gone", interrupted);
      contents.once("did-navigate", interrupted);
      try {
        contents.send("verify-material", token, kind, value);
      } catch (error) {
        finish(error);
      }
    });
}
module.exports = { rendererVerifier };
