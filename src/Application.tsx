import { useEffect, useState } from "react";
import type { AppRef } from "./app-types";
import { pilotApplications } from "./scorm";
export function Application({
  refData,
  interactive,
  generation,
}: {
  refData: AppRef;
  interactive: boolean;
  generation: number;
}) {
  const [grants, setGrants] = useState<string[]>([]);
  const [frame, setFrame] = useState(""),
    [error, setError] = useState("");
  const api = window.folioDesktop?.apps;
  const pilot = pilotApplications.get(refData.rev);
  useEffect(() => {
    if (!interactive || !api) return;
    let active = true,
      token = "";
    setFrame("");
    setError("");
    setGrants([]);
    const off = api.permissions((instance, types) => {
      if (instance === token && active) setGrants(types);
    });
    api
      .start(refData)
      .then((ready) => {
        token = ready.token;
        if (active) setFrame(ready.url);
        else void api.stop(token);
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      off();
      active = false;
      if (token) void api.stop(token);
    };
  }, [interactive, api, refData.rev, refData.entry, generation]);
  if (interactive && pilot)
    return (
      <iframe
        key={generation}
        className="app-content"
        title={refData.name}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={pilot}
      />
    );
  if (interactive && frame)
    return (
      <>
        <iframe
          className="app-content"
          title={refData.name}
          sandbox="allow-scripts allow-same-origin"
          allow="camera; microphone"
          referrerPolicy="no-referrer"
          src={frame}
        />
        {grants.length > 0 && (
          <span className="app-media-status" role="status">
            {grants
              .map((t) =>
                t === "audio" ? "Mikrofon freigegeben" : "Kamera freigegeben",
              )
              .join(" · ")}
          </span>
        )}
      </>
    );
  return (
    <div className="app-poster">
      {refData.preview ? (
        <img alt={refData.name} src={refData.preview} />
      ) : (
        <strong>{refData.name}</strong>
      )}
      {interactive && (
        <small>
          {error || (api ? "Wird geöffnet …" : "Interaktiv in Folio für macOS")}
        </small>
      )}
    </div>
  );
}
