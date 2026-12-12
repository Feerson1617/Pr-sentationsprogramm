import {
  MousePointer2,
  Pencil,
  Highlighter,
  Eraser,
  ScanEye,
  Undo2,
  Redo2,
} from "lucide-react";
import { IconButton } from "./ui";
import {useContext,useState} from "react";
import {PersonalColors} from "./personal-colors";
import {designDefaults} from "./design";
import type { BoardTool } from "./board";
const tools = [
  ["select", "Auswählen", MousePointer2],
  ["pen", "Stift", Pencil],
  ["marker", "Textmarker", Highlighter],
  ["eraser", "Radiergummi", Eraser],
  ["laser", "Laserpointer", ScanEye],
] as const;
const colors = [
  ["Anthrazit", "#283330"],
  ["Blau", "#245bb0"],
  ["Rot", "#bd4042"],
  ["Grün", "#347b55"],
  ["Gelb", "#f1be26"],
] as const;
export function BoardPalette({
  tool,
  choose,
  color,
  setColor,
  weight,
  setWeight,
  undo,
  hasUndo,
  hasRedo,
  designColors=designDefaults.palette,
}: {
  tool: BoardTool;
  choose: (t: BoardTool) => void;
  color: string;
  setColor: (c: string, completed?: boolean) => void;
  weight: number;
  setWeight: (n: number) => void;
  undo: (redo?: boolean) => void;
  hasUndo: boolean;
  hasRedo: boolean;
  designColors?:string[];
}) {
  const personal=useContext(PersonalColors),[more,setMore]=useState(false);
  const extra=[...new Set([...personal.slice(0,3),...designColors])].filter(c=>/^#[0-9a-f]{6}$/i.test(c)&&!colors.some(([,v])=>v===c)).slice(0,11);
  return (
    <div className="board-palette" role="toolbar" aria-label="Tafelwerkzeuge">
      <div>
        {tools.map(([name, label, Icon]) => (
          <button
            key={name}
            title={label}
            aria-label={label}
            aria-pressed={name === tool}
            onClick={() => choose(name)}
          >
            <Icon />
          </button>
        ))}
        <i />
        <IconButton
          title="Tafel · Rückgängig"
          disabled={!hasUndo}
          onClick={() => undo()}
        >
          <Undo2 />
        </IconButton>
        <IconButton
          title="Tafel · Wiederholen"
          disabled={!hasRedo}
          onClick={() => undo(true)}
        >
          <Redo2 />
        </IconButton>
      </div>
      {(tool === "pen" || tool === "marker") && (
        <div>
          {colors.map(([name, value]) => (
            <button
              key={value}
              title={name}
              aria-label={"Stiftfarbe " + name}
              aria-pressed={color === value}
              className="ink-swatch"
              onClick={() => setColor(value, true)}
            >
              <span style={{ background: value }} />
            </button>
          ))}
          <i />
          <input
            type="color"
            list="folio-palette"
            aria-label="Eigene Stiftfarbe"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
          {extra.length>0&&<button type="button" className="board-more-colors" title="Präsentationsfarben und persönliche Farben" aria-expanded={more} onClick={()=>setMore(v=>!v)}>···</button>}
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              title={["Fein", "Mittel", "Breit"][n - 1]}
              aria-label={"Strichstärke " + n}
              aria-pressed={n === weight}
              onClick={() => setWeight(n)}
            >
              <b style={{ width: 5 * n, height: 5 * n }} />
            </button>
          ))}
        </div>
      )}
      {more&&(tool==="pen"||tool==="marker")&&<div>{extra.map(value=><button type="button" key={value} title={"Stiftfarbe "+value} aria-label={"Stiftfarbe "+value} aria-pressed={color===value} className="ink-swatch" onClick={()=>setColor(value,true)}><span style={{background:value}}/></button>)}</div>}
    </div>
  );
}
