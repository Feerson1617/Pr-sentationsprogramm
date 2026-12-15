type Field = {
  serial: number;
  number: boolean;
  top: number;
  bottom: number;
  port: MessagePort;
};
const fields = new WeakMap<HTMLIFrameElement, Field>();

export function widgetField(el: Element | null) {
  return el instanceof HTMLIFrameElement ? fields.get(el) : undefined;
}

export function connectWidget(frame: HTMLIFrameElement, token: string) {
  const origin = "folio-app://" + token;
  if (!frame.src.startsWith(origin + "/") || !frame.contentWindow) return;
  const { port1, port2 } = new MessageChannel();
  const notify = () =>
    document.dispatchEvent(
      new CustomEvent("folio-widget-focus", { detail: frame }),
    );
  port1.onmessage = ({ data }) => {
    fields.delete(frame);
    if (
      data &&
      document.activeElement === frame &&
      Number.isSafeInteger(data.serial) &&
      typeof data.number === "boolean" &&
      Number.isFinite(data.top) &&
      Number.isFinite(data.bottom) &&
      data.top <= data.bottom
    ) {
      fields.set(frame, { ...data, port: port1 });
    }
    notify();
  };
  frame.contentWindow.postMessage("folio-widget-keys", origin, [port2]);
  return () => {
    port1.close();
    fields.delete(frame);
    notify();
  };
}
