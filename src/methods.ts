import { Axis3D, Triangle, Workflow } from "lucide-react";
import { relationBoard } from "./board-generators";
import { item, type Doc } from "./model";
import { emptyAssessment } from "./value-square";

function axes(
  doc: Doc,
  data?: ReturnType<typeof emptyAssessment>,
) {
  const board = item("valueSquare", {
    x: doc.width * 0.235,
    y: doc.height * 0.035,
    w: doc.width * 0.745,
    h: doc.height * 0.93,
  });
  if (data) board.valueSquare = data;
  return [
    board,
    item("valueLegend", {
      valueSource: board.id,
      x: doc.width * 0.022,
      y: doc.height * 0.045,
      w: doc.width * 0.205,
      h: Math.min(doc.height * 0.15, 108),
    }),
  ];
}

export const methods = [
  {
    id: "square",
    name: "Wertequadrat",
    icon: Axis3D,
    create: (d: Doc) => axes(d),
    features: ["positions", "legend"],
  },
  {
    id: "triangle",
    name: "Nachhaltigkeitsdreieck",
    icon: Triangle,
    create: (d: Doc) => axes(d, emptyAssessment()),
    features: ["positions", "legend"],
  },
  {
    id: "relations",
    name: "Wirkungsgefüge",
    icon: Workflow,
    create: relationBoard,
    features: ["links", "cards"],
  },
] as const;
export type Method = (typeof methods)[number];
