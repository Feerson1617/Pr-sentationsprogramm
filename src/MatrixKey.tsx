import { useState } from "react";
import { Floating } from "./Floating";
import { Legend } from "./MethodUI";
import { setRatings, type TableData } from "./table";
export function MatrixKey({
  t,
  save,
}: {
  t: TableData;
  save?: (t: TableData) => void;
}) {
  const [anchor, open] = useState<HTMLElement>();
  const values = t.ratings!;
  const content = values.map((e) => (
    <span key={e.id}>
      <b style={{ color: e.color }}>{e.symbol}</b> {e.name}
    </span>
  ));
  return save ? (
    <>
      <button
        className="matrix-key"
        title="Bewertungslegende bearbeiten"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => open(e.currentTarget)}
      >
        {content}
      </button>
      {anchor && (
        <Floating
          anchor={anchor}
          className="method-popup"
          label="Bewertungslegende"
          close={() => open(undefined)}
        >
          <Legend
            entries={values}
            min={1}
            add="Bewertung"
            change={(list) => save(setRatings(t, list))}
          />
          <button className="method-ok" onClick={() => open(undefined)}>
            Fertig
          </button>
        </Floating>
      )}
    </>
  ) : (
    <div className="matrix-key">{content}</div>
  );
}
