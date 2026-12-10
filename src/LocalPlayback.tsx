import { useLayoutEffect, useRef, useState } from "react";
import type { Item } from "./model";
import { pilotMedia } from "./scorm";
export function LocalPlayback({
  it,
  active: visible,
}: {
  it: Item;
  active: boolean;
}) {
  const ref = useRef<HTMLMediaElement | null>(null);
  const [message, setMessage] = useState("");
  const [opened, setOpened] = useState(false);
  const epoch = useRef(0),
    token = useRef(""),
    busy = useRef(false);
  const api = window.folioDesktop?.apps,
    resource = it.app!;
  const active = visible && (!!api || pilotMedia.has(resource.rev));
  useLayoutEffect(() => {
    const el = ref.current;
    setOpened(false);
    setMessage("");
    return () => {
      epoch.current++;
      busy.current = false;
      if (el) {
        el.pause();
        el.removeAttribute("src");
        el.load();
      }
      if (token.current) {
        void api?.stop(token.current);
        token.current = "";
      }
    };
  }, [active, resource.rev, resource.entry, api]);
  async function start() {
    if (!active || busy.current) return;
    busy.current = true;
    const generation = epoch.current;
    try {
      const session = api ? await api.startMedia(resource) : undefined;
      if (generation !== epoch.current) {
        if (session) await api?.stop(session.token);
        return;
      }
      const url = session?.url ?? pilotMedia.get(resource.rev);
      if (!url || !ref.current)
        throw Error("Medium ist lokal nicht verfügbar.");
      token.current = session?.token ?? "";
      ref.current.src = url;
      setOpened(true);
      setMessage("");
      await ref.current.play();
    } catch (e) {
      if (generation === epoch.current)
        setMessage(
          e instanceof Error && e.name === "NotAllowedError"
            ? "Zum Starten die Wiedergabetaste drücken."
            : "Wiedergabe fehlgeschlagen. Bitte Datei, Codec und Ressourcen prüfen.",
        );
    } finally {
      if (generation === epoch.current) busy.current = false;
    }
  }
  const Tag = it.kind === "video" ? "video" : "audio";
  return (
    <div
      className={"local-playback " + it.kind}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {active && (
        <Tag
          ref={(el) => {
            ref.current = el;
          }}
          style={{ display: opened ? "block" : "none" }}
          playsInline
          preload="none"
          controls
          loop={!!it.loop}
          aria-label={resource.name}
        />
      )}
      {!opened &&
        (active ? (
          <button className="media-start" onClick={() => void start()}>
            ▶ {resource.name}
          </button>
        ) : (
          <span>
            {it.kind === "video" ? "Video" : "Audio"} · {resource.name}
          </span>
        ))}
      {opened && active && (
        <button
          className="media-rewind"
          title="Zurück zum Anfang"
          onClick={() => {
            if (ref.current) ref.current.currentTime = 0;
          }}
        >
          ↤
        </button>
      )}
      {message && active && <small role="status">{message}</small>}
    </div>
  );
}
