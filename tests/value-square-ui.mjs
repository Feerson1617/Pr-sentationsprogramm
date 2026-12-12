import assert from "node:assert/strict";
import { valueLayout } from "../src/value-square.ts";

// A real renderer interaction test, shared by browser and native runs.
export async function exerciseValueSquare(page, shot=async()=>{}, tap=(x,y)=>page.mouse.click(x,y)) {
  const paper=page.locator(".paper");
  const board=paper.locator("[data-value-board]");
  const legend=paper.locator('[data-kind="valueLegend"]');
  const nav=page.locator(".live-navigation");
  const group=page.locator('.live-tool-group[data-insert-group="board"]');
  if (!(await group.getAttribute("open"))) await group.locator("summary").click();
  await group.getByTitle("Tafelbausteine einfügen",{exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Tafelbausteine",exact:true});
  await dialog.getByLabel("Baustein",{exact:true}).selectOption("values");
  await dialog.getByRole("button",{name:"Weiter",exact:true}).click();
  await board.waitFor();
  await legend.waitFor();
  const boardId=await board.getAttribute("data-value-board");
  const number=Number((await nav.getByTitle("Zur Folie wechseln").innerText()).split("/")[0].trim());
  const setText=async(label,value)=>{
    const input=paper.getByRole("textbox",{name:label,exact:true});
    await input.fill(value);
    await input.press("Enter");
    assert.equal(await input.inputValue(),value);
  };
  await setText("Linkes Achsenende","Mehr Schutz");
  await setText("Rechtes Achsenende","Mehr Nutzung");
  await setText("Oberes Achsenende","Natur");
  await setText("Unteres Achsenende","Wirtschaft");
  await shot("Wertequadrat-1-Blanko");
  const axis=async (name,value)=>{
    const b=await board.evaluate(el=>({w:el.viewBox.baseVal.width,h:el.viewBox.baseVal.height}));
    const g=valueLayout(b.w,b.h);
    const xy=name==="x"?[g.cx+value*g.span,g.cy]:[g.cx,g.cy-value*g.span];
    const screen=await board.evaluate((el,[x,y])=>{
      const p=el.createSVGPoint();p.x=x;p.y=y;
      const q=p.matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};
    },xy);
    const target=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.getAttribute("data-value-axis"),screen);
    assert.equal(target,name,"Achse muss erreichbar bleiben");
    await tap(screen.x,screen.y);
  };
  await axis("x",-.4);
  await paper.getByRole("button",{name:"Abbrechen",exact:true}).click();
  assert.equal(await board.locator("[data-value-group]").count(),0);
  // Four quadrants and the origin, then undo the five independent edits.
  for(const [x,y] of [[-.8,.6],[.7,-.54],[-.65,-.42],[.54,.8],[0,0]]){
    await axis("x",x);await axis(y===0?"x":"y",y);
  }
  assert.equal(await board.locator("[data-value-group]").count(),5);
  for(let n=0;n<5;n++)await nav.getByTitle("Rückgängig",{exact:true}).click();
  assert.equal(await board.locator("[data-value-group]").count(),0);
  await axis("y",.66);
  assert.equal(await board.locator("[data-value-group]").count(),0);
  await axis("x",.61);
  const position=(id)=>board.locator('[data-value-group="'+id+'"]');
  await position(1).waitFor();
  assert.equal(await board.locator("[data-value-hatch]").count(),0);
  assert.equal(await position(1).locator('path[stroke="#2864b5"]').count(),1);
  assert.equal(await legend.getByRole("textbox",{name:"Name Gruppe 1",exact:true}).inputValue(),"Gruppe 1");
  await paper.locator('[data-value-plus="1"]').click();
  const settings=page.locator(".value-options");
  await settings.waitFor();
  await settings.getByRole("button",{name:"Farbe Gelb",exact:true}).click();
  await position(1).locator('path[stroke="#b28705"]').waitFor();
  const dot=legend.locator('[data-value-legend-row="1"] .value-legend-dot');
  assert.equal(await dot.locator("span").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(178, 135, 5)");
  await settings.getByLabel("Schraffierung",{exact:true}).check();
  await board.locator('[data-value-hatch="1"]').waitFor();
  await page.keyboard.press("Escape");
  await settings.waitFor({state:"detached"});
  await setText("Name Gruppe 1","Naturschutzverband");
  await shot("Wertequadrat-2-Farbe-und-Schraffur");
  for(let n=2;n<=12;n++){
    await axis(n%2?"y":"x",n%2?.66:.61);
    await axis(n%2?"x":"y",n%2?.61:.66);
    await position(n).waitFor();
    assert.equal(await board.locator('[data-value-hatch="'+n+'"]').count(),0);
  }
  assert.equal(await legend.locator("[data-value-legend-row]").count(),12);
  const large=nav.getByTitle("Große Bedienflächen",{exact:true});
  if(await large.isVisible())await large.click();
  const marker=await dot.locator("span").boundingBox();
  assert.ok(marker.width>25&&Math.abs(marker.height-marker.width)<1.5,"Lesbare runde Legendenmarke");
  const colors=["Grün","Rot","Violett","Orange","Türkis","Anthrazit"];
  for(let n=1;n<=12;n++){
    const plus=paper.locator('[data-value-plus="'+n+'"]');
    const box=await plus.boundingBox();
    assert.ok(box.width>=43.5&&box.height>=43.5,"Tippfläche Gruppe "+n+" "+JSON.stringify(box));
    const x=box.x+box.width/2,y=box.y+box.height/2;
    const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest("[data-value-plus]")?.getAttribute("data-value-plus"),[x,y]);
    assert.equal(hit,String(n),"Bedienpunkt der Gruppe "+n+" überdeckt");
    await tap(x,y);
    await settings.waitFor();
    assert.equal(await settings.locator("strong").innerText(),n===1?"Naturschutzverband":"Gruppe "+n);
    if(n===12){
      await settings.getByRole("button",{name:"Y-Position korrigieren"}).click();
      await axis("y",.64);
      await plus.click();
      const input=settings.getByLabel("Eigene Gruppenfarbe");
      await input.fill("#ffffff");await input.blur();
      await position(n).locator('path[stroke="#ffffff"]').waitFor();
    }else if(n>1)await settings.getByRole("button",{name:"Farbe "+colors[(n-2)%colors.length],exact:true}).click();
    await page.keyboard.press("Escape");
    await settings.waitFor({state:"detached"});
  }
  // Check real taps after scrolling, including the lowest row beside the object menu.
  for(let n=1;n<=12;n++){
    const more=legend.locator('[data-value-legend-row="'+n+'"] .value-legend-more');
    await more.scrollIntoViewIfNeeded();
    const box=await more.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest("[data-value-legend-row]")?.getAttribute("data-value-legend-row"),[x,y]);
    assert.equal(hit,String(n),"Legendenaktion verdeckt: "+n);
    await tap(x,y);
    assert.equal(await settings.locator("strong").innerText(),n===1?"Naturschutzverband":"Gruppe "+n);
    await page.keyboard.press("Escape");await settings.waitFor({state:"detached"});
  }
  await legend.locator("[data-value-legend-row]").first().scrollIntoViewIfNeeded();
  // Clear the last menu's temporary emphasis via its legend row.
  const lastDot=legend.locator('[data-value-legend-row="12"] .value-legend-dot');
  if(await lastDot.getAttribute("aria-pressed")==="true")await lastDot.click();

  const all=legend.getByRole("button",{name:"Schraffierung aller Gruppen",exact:true});
  await all.click();
  assert.equal(await board.locator("[data-value-hatch]").count(),12);
  await shot("Wertequadrat-3-Zwoelf-mit-Schraffur");
  await all.click();
  assert.equal(await board.locator("[data-value-hatch]").count(),0);
  await dot.click();
  assert.equal(await dot.getAttribute("aria-pressed"),"true");
  await shot("Wertequadrat-Hervorgehoben");
  await dot.click();
  await shot("Wertequadrat-4-Ohne-Schraffur");
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  assert.equal(await board.locator("[data-value-hatch]").count(),12);
  await all.click();
  assert.equal(await board.locator("[data-value-hatch]").count(),0);
  await nav.getByTitle("Zur Folie wechseln",{exact:true}).click();
  let picker=page.getByRole("dialog",{name:"Zur Folie wechseln",exact:true});
  assert.equal(await picker.locator(".value-inline-name,.value-plus").count(),0);
  const other=number===1?2:1;
  await picker.getByLabel("Foliennummer",{exact:true}).fill(String(other));
  await picker.getByRole("button",{name:"Wechseln",exact:true}).click();
  await board.waitFor({state:"detached"});
  await nav.getByTitle("Zur Folie wechseln",{exact:true}).click();
  picker=page.getByRole("dialog",{name:"Zur Folie wechseln",exact:true});
  await picker.getByLabel("Foliennummer",{exact:true}).fill(String(number));
  await picker.getByRole("button",{name:"Wechseln",exact:true}).click();
  await board.waitFor();
  assert.equal(await board.getAttribute("data-value-board"),boardId);
  assert.equal(await board.locator("[data-value-group]").count(),12);
  assert.equal(await legend.getByRole("textbox",{name:"Name Gruppe 1",exact:true}).inputValue(),"Naturschutzverband");
  return boardId;
}
