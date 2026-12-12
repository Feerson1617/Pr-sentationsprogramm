const { spawn } = require("node:child_process");
const { join } = require("node:path");

function runHelper(packaged, mode, input, signal) {
  const command = packaged
    ? join(process.resourcesPath, "folio-mac-image")
    : "/usr/bin/swift";
  const args = packaged ? [mode] : [join(__dirname, "mac-image.swift"), mode];
  return new Promise((resolve, reject) => {
    if(signal?.aborted){reject(Error("Texterkennung abgebrochen."));return;}
    const process = spawn(command, args, { stdio: ["pipe", "pipe", "ignore"] });
    const chunks = [];
    // Vision can need over a minute to initialize its local recognition model.
    const timeout = mode === "ocr" ? 150_000 : 60_000;
    let timedOut=false;
    const kill=()=>process.kill("SIGKILL");
    const timer=setTimeout(()=>{timedOut=true;kill();},timeout);
    signal?.addEventListener("abort",kill,{once:true});
    const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener("abort",kill);};
    const failure=()=>Error(signal?.aborted?"Texterkennung abgebrochen.":timedOut?"Zeitlimit der lokalen Bildverarbeitung erreicht.":"macOS konnte die Bilddaten nicht lesen.");
    process.stdout.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("error", () => {
      // The process may reject the image before reading all its input.
      // Its exit status is handled below.
    });
    process.once("error", () => {
      cleanup();
      reject(failure());
    });
    process.once("close", (code) => {
      cleanup();
      if (code === 0&&!signal?.aborted&&!timedOut) resolve(Buffer.concat(chunks));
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

let recognition=null;
async function recognizeText(packaged, bytes, token="legacy") {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength || bytes.byteLength>30_000_000)
    throw Error("Texterkennung benötigt ein PNG-Bild unter 30 MB.");
  if(typeof token!=="string"||!token||token.length>128)throw Error("Ungültige Erkennungsanfrage.");
  if(recognition)throw Error("Eine Texterkennung läuft bereits.");
  const job={token,controller:new AbortController()};
  recognition=job;
  try {
    const lines=JSON.parse(await runHelper(packaged,"ocr",Buffer.from(bytes),job.controller.signal));
    if(!Array.isArray(lines)||lines.length>1000||lines.some(v=>typeof v!=="string"||v.length>4000))
      throw Error("Ungültiges Texterkennungsergebnis.");
    return lines;
  } finally { if(recognition===job)recognition=null; }
}
function cancelRecognition(token){
  if(!recognition||recognition.token!==token)return false;
  stopRecognition();
  return true;
}
function stopRecognition(){
  const job=recognition;
  recognition=null;
  job?.controller.abort();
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
module.exports = { decodeHEIF, pasteImages, recognizeText, cancelRecognition, stopRecognition, generateQR };
