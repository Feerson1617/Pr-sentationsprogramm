export async function recognitionPng(
  canvas: HTMLCanvasElement,
): Promise<ArrayBuffer> {
  try {
    // Chromium can defer the toBlob callback for seconds before starting Vision.
    // Bound the synchronous work and extra base64 copy to small selections.
    if (canvas.width * canvas.height <= 1024 * 1024) {
      const prefix = "data:image/png;base64,";
      const url = canvas.toDataURL("image/png");
      if (!url.startsWith(prefix)) throw Error("Ausschnitt nicht lesbar.");
      const raw = atob(url.slice(prefix.length));
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return bytes.buffer;
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Ausschnitt nicht lesbar."))),
        "image/png",
      ),
    );
    return blob.arrayBuffer();
  } finally {
    canvas.width = 0;
  }
}
