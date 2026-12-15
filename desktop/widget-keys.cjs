// Only immutable, audited single-file widgets may receive keyboard commands.
// The hash covers the manifest including the entry name and content digest.
const revisions = new Map([
  [
    "gruppen.html",
    "5e721e7907ab38cca0d3e1d6f1ea7f4dc4d27883030ecd5d5e38465c7f374e44",
  ],
  [
    "arbeitsphasen.html",
    "c8b8a5118e9fbb321425d665f1b06e5e2771d67b6d942b693dfa79e38c3d39dc",
  ],
]);
function supportsKeys(ref) {
  return revisions.has(ref.entry) && revisions.get(ref.entry) === ref.rev;
}

// Runs inside the guest. The parent receives only a field kind and its
// fractional bounds. No field contents or document access cross the boundary.
function connectKeys() {
  function connect(event) {
    if (
      event.source !== parent ||
      event.origin !== "folio://studio" ||
      event.data !== "folio-widget-keys" ||
      event.ports.length !== 1
    )
      return;
    removeEventListener("message", connect);
    const port = event.ports[0];
    let serial = 0;
    function focused() {
      const field = document.activeElement;
      if (
        !(
          field instanceof HTMLTextAreaElement ||
          (field instanceof HTMLInputElement &&
            ["text", "number"].includes(field.type))
        ) ||
        !document.hasFocus() ||
        field.disabled ||
        field.readOnly ||
        !field.getClientRects().length
      )
        return;
      return field;
    }
    function announce() {
      const field = focused();
      serial++;
      if (!field) return port.postMessage(null);
      const rect = field.getBoundingClientRect();
      port.postMessage({
        serial,
        number: field.type === "number",
        top: rect.top / innerHeight,
        bottom: rect.bottom / innerHeight,
      });
    }
    document.addEventListener("focusin", announce);
    document.addEventListener("focusout", () => queueMicrotask(announce));
    addEventListener("blur", announce);
    addEventListener("focus", announce);
    port.onmessage = ({ data }) => {
      const field = focused();
      if (!field || data?.serial !== serial || typeof data.key !== "string")
        return;
      const key = data.key;
      if (key === "Undo") document.execCommand("undo");
      else if (key === "Backspace") document.execCommand("delete");
      else if (key === "Enter" && field instanceof HTMLInputElement)
        field.blur();
      else if (key === "Enter" || (key.length === 1 && key >= " "))
        document.execCommand("insertText", false, key === "Enter" ? "\n" : key);
    };
    addEventListener("pagehide", () => port.close(), { once: true });
    announce();
  }
  addEventListener("message", connect);
}
module.exports = {
  supportsKeys,
  script: "<script>(" + connectKeys.toString() + ")()</script>",
};
