const el = (s) => document.querySelector(s),
  video = el("video"),
  canvas = el("canvas"),
  status = el("output");
let stream;
function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  video.hidden = true;
  el("#freeze").disabled = true;
  el("#stop").disabled = true;
}
el("#start").onclick = async () => {
  try {
    stop();
    const id = el("#device").value;
    stream = await navigator.mediaDevices.getUserMedia({
      video: id ? { deviceId: { exact: id } } : true,
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    video.hidden = false;
    canvas.hidden = true;
    el("#freeze").disabled = false;
    el("#stop").disabled = false;
    status.textContent = "Kamera aktiv";
    const devices = await navigator.mediaDevices.enumerateDevices();
    el("#device").replaceChildren(
      new Option("Systemauswahl", ""),
      ...devices
        .filter((d) => d.kind === "videoinput")
        .map((d, i) => new Option(d.label || "Kamera " + (i + 1), d.deviceId)),
    );
    el("#device").value = id;
  } catch (e) {
    stop();
    status.textContent = e.message;
  }
};
el("#freeze").onclick = () => {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  canvas.hidden = false;
  video.hidden = true;
  el("#save").disabled = false;
  status.textContent = "Standbild im Arbeitsspeicher";
};
el("#stop").onclick = () => {
  stop();
  status.textContent = "Übertragung beendet";
};
el("#save").onclick = () =>
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Standbild.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
addEventListener("pagehide", stop);
