import { connectWidget } from "./widget-keys";
import { useEffect, useState, useLayoutEffect, useRef } from "react";
import type { AppRef } from "./app-types";
import {preparedPhaseUrl,type PhasePlan} from "./phase-plan";
import { pilotApplications } from "./scorm";
export function Application({
  viewport,
  refData,
  interactive,
  generation,
  phasePlan,
}: {
  refData: AppRef;
  viewport?: { w: number; h: number };
  interactive: boolean;
  generation: number;
  phasePlan?:PhasePlan;
}) {
  const [grants, setGrants] = useState<string[]>([]);
  const [frame, setFrame] = useState(""),
    [error, setError] = useState("");
  const keys = useRef<string | null>(null);
  const disconnect = useRef<(() => void) | undefined>(undefined);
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
        if (active) {
          keys.current = ready.keyboard ? token : null;
          setFrame(ready.url);
        }
        else void api.stop(token);
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      off();
      active = false;
      keys.current = null;
      disconnect.current?.();
      if (token) void api.stop(token);
    };
  }, [interactive, api, refData.rev, refData.entry, generation]);
  const surface = useRef<HTMLDivElement>(null),
    [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = surface.current;
    if (!el || !viewport) return;
    const measure = () =>
      setScale(
        Math.min(el.clientWidth / viewport.w, el.clientHeight / viewport.h),
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewport?.w, viewport?.h, interactive, pilot, frame]);
  const configuredFrame=frame?preparedPhaseUrl(frame,refData,phasePlan):frame;
  if(interactive&&frame&&configuredFrame===null)return <div className="app-poster"><strong>{refData.name}</strong><small>Vorbereiteter Arbeitsphasen-Plan kann mit dieser Werkzeugversion nicht geöffnet werden.</small></div>;
  if (interactive && (pilot || configuredFrame))
    return (
      <div className="app-viewport" ref={surface}>
        <iframe
          key={pilot ? generation : configuredFrame}
          className="app-content"
          onLoad={event => {
            disconnect.current?.();
            if (!pilot && keys.current)
              disconnect.current = connectWidget(event.currentTarget, keys.current);
          }}
          title={refData.name}
          style={
            viewport
              ? {
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: viewport.w,
                  height: viewport.h,
                  transform: "translate(-50%, -50%) scale(" + scale + ")",
                }
              : undefined
          }
          sandbox={pilot ? "allow-scripts" : "allow-scripts allow-same-origin"}
          allow={pilot ? undefined : "camera; microphone"}
          referrerPolicy="no-referrer"
          srcDoc={pilot || undefined}
          src={pilot ? undefined : configuredFrame??undefined}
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
      </div>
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
