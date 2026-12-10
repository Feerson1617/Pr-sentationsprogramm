import {
  ArrowUp,
  ArrowDown,
  ArrowUpToLine,
  ArrowDownToLine,
} from "lucide-react";
import { layerCommands, type LayerCommand } from "./layers";
const icons = {
  forward: ArrowUp,
  backward: ArrowDown,
  front: ArrowUpToLine,
  back: ArrowDownToLine,
};
export function LayerButtons({
  act,
  locked,
}: {
  act: (command: LayerCommand) => void;
  locked: boolean;
}) {
  return (
    <div className="layer-buttons">
      {(Object.keys(layerCommands) as LayerCommand[]).map((cmd) => {
        const Icon = icons[cmd];
        return (
          <button
            title={layerCommands[cmd]}
            key={cmd}
            disabled={locked}
            onClick={() => act(cmd)}
          >
            <Icon />
            {layerCommands[cmd]}
          </button>
        );
      })}
    </div>
  );
}
