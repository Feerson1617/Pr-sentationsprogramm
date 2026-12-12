import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function IconButton({
  title,
  children,
  active,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  title: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={"icon-button" + (active ? " active" : "")}
      title={title}
      aria-label={title}
      {...rest}
    >
      {children}
    </button>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  className = "",
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"modal" + (wide ? " wide" : "") + (className?" "+className:"")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <IconButton title="Schließen" onClick={close}>
          <X />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
export type Field = {
  name: string;
  label: string;
  initial?: string;
  options?: { value: string; label: string }[];
  optional?: boolean;
};
export type Ask = (
  title: string,
  action: string,
  fields?: Field[],
  detail?: string,
) => Promise<Record<string, string> | null>;
export function FormDialog({
  request,
  finish,
}: {
  request: { title: string; action: string; fields: Field[]; detail?: string };
  finish: (v: Record<string, string> | null) => void;
}) {
  return (
    <Modal title={request.title} close={() => finish(null)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const result = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          if (
            request.fields.some((f) => !f.optional && !result[f.name]?.trim())
          )
            return;
          finish(result);
        }}
      >
        {request.detail && <p className="dialog-detail">{request.detail}</p>}
        {request.fields.map((f) => (
          <label className="field" key={f.name}>
            {f.label}
            {f.options ? (
              <select name={f.name} aria-label={f.label} defaultValue={f.initial}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={f.name}
                aria-label={f.label}
                required={!f.optional}
                defaultValue={f.initial}
                autoFocus
              />
            )}
          </label>
        ))}
        <footer>
          <button type="button" onClick={() => finish(null)}>
            Abbrechen
          </button>
          <button className="primary">{request.action}</button>
        </footer>
      </form>
    </Modal>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <i aria-hidden>
        <b />
        <b />
        <b />
      </i>
      Folio
    </span>
  );
}
