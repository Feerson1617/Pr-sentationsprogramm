import {renderToStaticMarkup} from "react-dom/server";
import {ValueSquareArt,ValueLegendArt} from "./ValueSquare";
import {valueSource} from "./value-square";
import type {Doc,Item} from "./model";
export async function drawValues(c:CanvasRenderingContext2D,it:Item,doc:Doc){
  const board=it.kind==="valueSquare"?it:valueSource(doc,it);
  const img=new Image();
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(renderToStaticMarkup(it.kind==="valueSquare"&&it.valueSquare?<ValueSquareArt it={it} plan={it.valueSquare}/>:<ValueLegendArt it={it} plan={board?.hidden?undefined:board?.valueSquare}/>));
  await img.decode();c.drawImage(img,0,0,it.w,it.h);
}
