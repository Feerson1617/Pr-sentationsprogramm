// Runs solely in the guest DOM. No callbacks to the host, privileged objects,
// source rewriting or changes to the application's permissions.
function localButtonTaps() {
  if (location.protocol !== "folio-app:") return;
  let tap = null;
  const cancel = () => {
    tap = null;
  };
  const button = (el) =>
    el?.closest?.(
      'button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"]',
    );
  window.addEventListener(
    "touchstart",
    (e) => {
      cancel();
      const target = button(e.target);
      if (
        !e.isTrusted ||
        !target ||
        e.defaultPrevented ||
        e.touches.length !== 1
      )
        return;
      const { identifier, clientX, clientY } = e.touches[0];
      tap = { target, identifier, clientX, clientY, start: e.timeStamp };
    },
    { passive: true },
  );
  function samePoint(t) {
    return (
      tap &&
      t.identifier === tap.identifier &&
      Math.hypot(t.clientX - tap.clientX, t.clientY - tap.clientY) <= 7
    );
  }
  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1 || !samePoint(e.touches[0])) cancel();
    },
    { passive: true },
  );
  window.addEventListener("touchcancel", cancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("click", cancel, true);
  // Chromium on macOS can re-transform the compatibility click as though
  // a guest-local coordinate were a window coordinate. Consume that click
  // only for a completed, unhandled tap on the same visible HTML button.
  window.addEventListener(
    "touchend",
    (e) => {
      const t = e.changedTouches[0];
      const valid =
        e.isTrusted &&
        !e.defaultPrevented &&
        e.cancelable &&
        !e.touches.length &&
        t &&
        samePoint(t) &&
        e.timeStamp - tap.start < 500;
      const target = tap?.target;
      cancel();
      if (
        !valid ||
        !(target instanceof HTMLElement) ||
        !target.isConnected ||
        target.matches(':disabled,[aria-disabled="true"]') ||
        target !== button(document.elementFromPoint(t.clientX, t.clientY))
      )
        return;
      e.preventDefault();
      if (e.defaultPrevented) target.click();
    },
    { passive: false },
  );
}

function installAppTaps(contents) {
  if (process.platform !== "darwin") return;
  contents.on(
    "did-frame-finish-load",
    (_event, mainFrame, processId, routingId) => {
      if (mainFrame || contents.isDestroyed()) return;
      const child = contents.mainFrame.frames.find(
        (f) => f.processId === processId && f.routingId === routingId,
      );
      if (!child?.url.startsWith("folio-app://")) return;
      // A slide change can destroy the frame before the script executes.
      void child
        .executeJavaScript("(" + localButtonTaps.toString() + ")()", false)
        .catch(() => {});
    },
  );
}
module.exports = { installAppTaps };
