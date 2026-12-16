import {workshop,templates,type Workshop} from "./workshop";
import {livingDock} from "./living";
import {lifeLines} from "./life-lines";
import {decisionMatrix} from "./table";
import { Table2,ChartLine,Columns3,Layers,Scale,Axis3D, Triangle, Workflow } from "lucide-react";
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

function sheet(doc:Doc, mode:Workshop["mode"]){
 return [item("workshop",{x:doc.width*.02,y:doc.height*.025,w:doc.width*.96,h:doc.height*.95,workshop:workshop(mode)})];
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
  {id:"balance",name:"Argumentationswippe",icon:Scale,create:(d:Doc)=>sheet(d,"balance"),features:["cards","legend","balance"]},
  {id:"living",name:"Lebendige Methode",icon:Layers,create:(d:Doc)=>[livingDock(d)],features:["links","cards","legend","materials"]},
  {id:"life",name:"Lebenslinien",icon:ChartLine,create:(d:Doc)=>[item("chart",{x:d.width*.034,y:d.height*.04,w:d.width*.93,h:d.height*.92,chart:lifeLines()})],features:["events","legend","lines"]},
  {id:"sort",name:"Sortierboard",icon:Columns3,create:(d:Doc)=>sheet(d,"sort"),features:["cards","legend","categories"],templates},
  {id:"matrix",name:"Entscheidungsmatrix",icon:Table2,create:(d:Doc)=>[item("table",{x:d.width*.072,y:d.height*.116,w:d.width*.85,h:d.height*.76,table:decisionMatrix(),size:23,align:"center"})],features:["criteria","legend","ratings"]},
] as const;
export type Method = (typeof methods)[number];
