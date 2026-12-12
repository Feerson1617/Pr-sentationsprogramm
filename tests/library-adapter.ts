// Headless filesystem tests share the production schema. The Electron suite
// exercises Blink image decoding, PDF.js and the sandboxed validation bridge.
import { LibraryStore as Store } from "../desktop/library.cjs";
import { attachLibrary as attach } from "../desktop/library-ipc.cjs";
import { readWorkspace, verifiedDoc } from "../src/validation";
import { loadImage } from "@napi-rs/canvas";
Object.assign(globalThis, {
  CSS: {
    supports: (_: string, value: string) =>
      /^(#[a-f0-9]{3,8}|transparent|white|black)$/i.test(value),
  },
  Image: class {
    src = "";
    async decode() {
      const bytes = Buffer.from(this.src.split(",")[1], "base64");
      if (
        this.src.startsWith("data:image/png;") &&
        bytes.subarray(-8, -4).toString() !== "IEND"
      )
        throw Error("PNG unvollständig.");
      await loadImage(bytes);
    }
  },
});
export async function verify(kind: string, value: unknown) {
  if (kind === "cover") {
    await verifiedDoc(value);
    return "";
  }
  if (kind === "project") await verifiedDoc(value);
  else {
    const issues: string[] = [];
    await readWorkspace(value, issues);
    if (issues.length) throw Error(issues.join(" · "));
  }
}
export class LibraryStore extends Store {
  constructor(root: string, local: string) {
    super(root, local, verify);
  }
}
export const attachLibrary = (options: object) =>
  attach({ ...options, verify });
