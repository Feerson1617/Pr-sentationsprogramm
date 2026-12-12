const { spawn } = require("node:child_process");
const { join } = require("node:path");

function runHelper(packaged, mode, input) {
  const command = packaged
    ? join(process.resourcesPath, "folio-mac-image")
    : "/usr/bin/swift";
  const args = packaged ? [mode] : [join(__dirname, "mac-image.swift"), mode];
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, { stdio: ["pipe", "pipe", "ignore"] });
    const chunks = [];
    // Vision can need over a minute to initialize its local recognition model.
    const timeout = mode === "ocr" ? 150_000 : 60_000;
    const timer = setTimeout(() => process.kill("SIGKILL"), timeout);
    const failure = () => Error("macOS konnte die Bilddaten nicht lesen.");
    process.stdout.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("error", () => {
      // The process may reject the image before reading all its input.
      // Its exit status is handled below.
    });
    process.once("error", () => {
      clearTimeout(timer);
      reject(failure());
    });
    process.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(chunks));
      else reject(failure());
    });
    process.stdin.end(input);
  });
}

async function decodeHEIF(packaged, bytes) {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength)
    throw Error("Bilddatei ist leer.");
  return runHelper(packaged, "convert", Buffer.from(bytes));
}

async function pasteImages(packaged) {
  const json = await runHelper(packaged, "paste");
  return JSON.parse(json).map(({ name, mime, data }) => ({
    name,
    mime,
    data: Buffer.from(data, "base64"),
  }));
}

let recognizing=false;
async function recognizeText(packaged, bytes) {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength || bytes.byteLength>30_000_000)
    throw Error("Texterkennung benötigt ein PNG-Bild unter 30 MB.");
  if(recognizing)throw Error("Eine Texterkennung läuft bereits.");
  recognizing=true;
  try {
    const lines=JSON.parse(await runHelper(packaged,"ocr",Buffer.from(bytes)));
    if(!Array.isArray(lines)||lines.length>1000||lines.some(v=>typeof v!=="string"||v.length>4000))
      throw Error("Ungültiges Texterkennungsergebnis.");
    return lines;
  } finally { recognizing=false; }
}
let qrBusy=false;
async function generateQR(packaged, value) {
  if(typeof value!=="string"||!value||value.length>2048)throw Error("Bitte eine gültige Webadresse eingeben.");
  let url;
  try { url=new URL(value); } catch {throw Error("Bitte eine vollständige Webadresse eingeben.");}
  if(!["https:","http:"].includes(url.protocol)||!url.hostname||url.username||url.password||Buffer.byteLength(url.href,"utf8")>512||!(/^[\x21-\x7e]+$/.test(url.href)))throw Error("QR-Code: HTTP(S)-Adresse ohne Zugangsdaten, maximal 512 Zeichen.");
  if(qrBusy)throw Error("Ein QR-Code wird bereits erstellt.");
  qrBusy=true;
  try{return await runHelper(packaged,"qr",Buffer.from(url.href,"ascii"));}
  finally{qrBusy=false;}
}
module.exports = { decodeHEIF, pasteImages, recognizeText, generateQR };
