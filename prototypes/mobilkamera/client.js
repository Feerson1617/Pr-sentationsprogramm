"use strict";
const query = (s) => document.querySelector(s);
const button = (id) => query("#" + id);
const video = query("video"),
  canvas = query("canvas"),
  status = query("[role=status]");
const fragment = new URLSearchParams(location.hash.slice(1));
const teacher = fragment.has("lehrkraft");
let key = fragment.get(teacher ? "lehrkraft" : "mobil");
history.replaceState(null, "", "/");
let token = key,
  joined = teacher,
  pc,
  stream,
  qrURL,
  pending = false,
  polling = false,
  epoch = 0,
  connectionTimeout;
const labels = {
  getrennt: "Verbindung beendet.",
  eingeladen: "QR-Code mit dem Mobilgerät öffnen.",
  angefragt: teacher
    ? "Ein Gerät fragt an. Anfrage am Mobilgerät abgleichen und bestätigen."
    : "Die Lehrkraft bestätigt die Anfrage.",
  bestätigt: teacher
    ? "Das Gerät kann seine Kamera jetzt freigeben."
    : "Verbindung bestätigt. Kamera bei Bedarf freigeben.",
  angebot: "Lokale Videoverbindung wird aufgebaut.",
  verbunden: "Direkte Verbindung wird hergestellt.",
};
async function signal(action, fields = {}) {
  const response = await fetch("/signal", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ action, ...fields }),
    cache: "no-store",
  });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? "Einladung abgelaufen oder Verbindung beendet."
        : "Kopplung fehlgeschlagen.",
    );
  return response.json();
}
function show(id, visible) {
  button(id).hidden = !visible;
}
function hideQR() {
  query("figure").hidden = true;
  if (qrURL) URL.revokeObjectURL(qrURL);
  qrURL = null;
  query("img").removeAttribute("src");
  button("link").removeAttribute("href");
}
function disconnect() {
  ++epoch;
  clearTimeout(connectionTimeout);
  stream?.getTracks().forEach((t) => t.stop());
  if (pc) {
    pc.onconnectionstatechange = null;
    pc.ontrack = null;
    pc.close();
  }
  stream = pc = null;
  video.srcObject = null;
  video.hidden = true;
  ["end", "start", "freeze", "approve"].forEach((id) => show(id, false));
  hideQR();
}
function showPhase(phase, code) {
  status.textContent =
    (phase === "verbunden" && pc?.connectionState === "connected"
      ? "Kamera verbunden."
      : labels[phase]) +
    (phase === "angefragt" && code ? " Vergleichscode " + code : "");
  if (phase !== "eingeladen") hideQR();
  show("approve", teacher && phase === "angefragt");
  show("start", !teacher && phase === "bestätigt" && !pc);
  show("end", phase !== "getrennt");
}
function makePeer() {
  const peer = new RTCPeerConnection({ iceServers: [] });
  connectionTimeout = setTimeout(() => {
    if (pc === peer && peer.connectionState !== "connected")
      void finish(
        "Direktverbindung nicht verfügbar. Die lokale Dokumentenkamera verwenden.",
      );
  }, 20000);
  peer.ontrack = (event) => {
    if (peer !== pc) return;
    video.srcObject = event.streams[0] || new MediaStream([event.track]);
    video.hidden = false;
    canvas.hidden = true;
  };
  peer.onconnectionstatechange = () => {
    if (peer === pc && peer.connectionState === "connected")
      clearTimeout(connectionTimeout);
    if (
      peer === pc &&
      ["failed", "closed", "disconnected"].includes(peer.connectionState)
    ) {
      void finish(
        "Direkte Verbindung getrennt. Bei gesperrtem Schul-WLAN die lokale Kamera verwenden.",
      );
    }
  };
  return peer;
}
async function gather(peer, description) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState !== "complete") {
    await new Promise((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        peer.removeEventListener("icegatheringstatechange", change);
      };
      const change = () => {
        if (peer.iceGatheringState === "complete") {
          done();
          resolve();
        }
      };
      const timer = setTimeout(() => {
        done();
        reject(Error("Keine vollständigen lokalen Verbindungsdaten."));
      }, 8000);
      peer.addEventListener("icegatheringstatechange", change);
      change();
    });
  }
  const sdp = peer.localDescription.sdp;
  if (!/^a=candidate:/m.test(sdp))
    throw Error(
      "Direktverbindung nicht verfügbar. Die lokale Dokumentenkamera verwenden.",
    );
  return sdp;
}
async function finish(message) {
  const ended = signal("beenden").catch(() => {});
  if (!teacher) joined = false;
  disconnect();
  status.textContent = message;
  await ended;
}
function action(id, handler) {
  button(id).onclick = async () => {
    if (pending) return;
    pending = true;
    try {
      await handler();
    } catch (error) {
      await finish(error.message);
    } finally {
      pending = false;
    }
  };
}
action("invite", async () => {
  disconnect();
  const invite = await signal("einladen");
  qrURL = URL.createObjectURL(new Blob([invite.qr], { type: "image/svg+xml" }));
  query("img").src = qrURL;
  button("link").href = invite.link;
  query("figure").hidden = false;
  showPhase("eingeladen");
});
action("join", async () => {
  const result = await signal("beitreten");
  token = result.key;
  key = null;
  joined = true;
  show("join", false);
  showPhase("angefragt", result.code);
});
action("approve", async () => showPhase((await signal("freigeben")).phase));
action("start", async () => {
  const turn = epoch;
  const capture = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" } },
    audio: false,
  });
  if (turn !== epoch) {
    capture.getTracks().forEach((t) => t.stop());
    return;
  }
  stream = capture;
  const peer = (pc = makePeer());
  for (const track of stream.getVideoTracks()) {
    peer.addTrack(track, stream);
    track.onended = () => {
      if (pc === peer) void finish("Kamera getrennt.");
    };
  }
  video.srcObject = stream;
  video.hidden = false;
  const sdp = await gather(peer, await peer.createOffer());
  if (pc === peer) showPhase((await signal("angebot", { sdp })).phase);
});
button("end").onclick = () => void finish("Verbindung beendet.");
button("freeze").onclick = () => {
  if (!video.videoWidth) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  canvas.hidden = false;
  video.hidden = true;
};
video.onloadeddata = () => show("freeze", teacher);
async function poll() {
  if (!joined || pending || polling || !token) return;
  polling = true;
  const turn = epoch;
  try {
    const state = await signal("status");
    if (turn !== epoch || pending) return;
    if (state.phase === "getrennt") {
      if (pc || !query("figure").hidden) disconnect();
      showPhase("getrennt");
      return;
    }
    showPhase(state.phase, state.code);
    if (teacher && state.phase === "angebot" && !pc) {
      const peer = (pc = makePeer());
      await peer.setRemoteDescription({ type: "offer", sdp: state.offer });
      const sdp = await gather(peer, await peer.createAnswer());
      if (pc === peer) await signal("antwort", { sdp });
    } else if (!teacher && state.answer && pc && !pc.remoteDescription) {
      await pc.setRemoteDescription({ type: "answer", sdp: state.answer });
    }
  } catch (error) {
    if (turn === epoch) {
      if (!teacher) joined = false;
      disconnect();
      status.textContent = error.message;
    }
  } finally {
    polling = false;
  }
}
window.addEventListener("pagehide", () => {
  if (joined && token)
    void fetch("/signal", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ action: "beenden" }),
    }).catch(() => {});
  disconnect();
  joined = false;
});
show("invite", teacher && !!token);
show("join", !teacher && !!token);
if (teacher) status.textContent = "Mobilgerät einladen.";
if (!teacher && token)
  status.textContent = "Verbindung bei der Lehrkraft anfragen.";
setInterval(poll, 650);
