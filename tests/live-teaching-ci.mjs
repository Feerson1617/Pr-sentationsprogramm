import assert from "node:assert/strict";
import {join} from "node:path";

// Real UI, mouse, wheel and keyboard inputs in the signed native release bundle.
export async function liveTeachingChecks(page,evidence){
  const nav=page.locator(".live-navigation"),paper=page.locator(".paper"),insert=page.locator(".live-insert-panel");
  const count=()=>paper.locator("[data-item]").count();
  const waitCount=n=>page.waitForFunction(n=>document.querySelectorAll(".paper [data-item]").length===n,n);
  const title=name=>insert.getByTitle(name,{exact:true});
  async function tools(on){
    if(await insert.isVisible()!==on)await nav.getByTitle(on?"Werkzeuge einblenden":"Werkzeuge ausblenden",{exact:true}).click();
    await insert.waitFor({state:on?"visible":"detached"});
    assert.equal(await page.locator(".studio.live .inspector").count(),0);
  }
  await tools(true);
  await nav.getByTitle("Neue Folie",{exact:true}).click();await waitCount(0);
  const group=insert.locator('[data-insert-group="board"]');
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
  await title("Tafelbausteine einfügen").click();
  const picker=page.getByRole("dialog",{name:"Tafelbausteine",exact:true});
  await picker.getByLabel("Baustein",{exact:true}).selectOption("relations");
  await picker.getByRole("button",{name:"Weiter",exact:true}).click();
  await waitCount(5);
  await tools(false);
  const plus=paper.locator("[data-relation-for]");
  assert.equal(await plus.count(),3);
  const first=await plus.first().getAttribute("data-relation-for");
  const original=paper.locator('[data-item="'+first+'"]');
  const geo=await original.getAttribute("style");
  const extend=paper.locator('[data-relation-for="'+first+'"]');
  await extend.click();await waitCount(7);
  await extend.click();await waitCount(9);
  assert.equal(await plus.count(),5);
  assert.equal(await paper.getByText("Neue Karte",{exact:true}).count(),2);
  assert.equal(await original.getAttribute("style"),geo,"Existing cards must not move");
  await page.screenshot({path:join(evidence,"05-wirkungsgefuege-verzweigt.png")});
  // A branch pair is a single undo. The original source and its first branch remain.
  await nav.getByTitle("Rückgängig",{exact:true}).click();await waitCount(7);
  assert.equal(await plus.count(),4);
  // Real editable connector caption must sit centered on its drawn polyline.
  const arrow=paper.locator("[data-line]").first();
  // A horizontal SVG polyline has a zero-height DOM bounding box; Playwright's
  // locator click incorrectly treats it as invisible. Use the actual painted
  // path midpoint and require real hit-testing + a trusted double click.
  const point=await arrow.evaluate(el=>{
    const line=el.querySelector("polyline");
    const p=line.getPointAtLength(line.getTotalLength()/2).matrixTransform(line.getScreenCTM());
    const hit=document.elementFromPoint(p.x,p.y);
    el.addEventListener("dblclick",e=>{if(e.isTrusted)el.setAttribute("data-ci-dblclick","true");},{once:true});
    return {x:p.x,y:p.y,hit:!!hit&&el.contains(hit)};
  });
  assert.ok(point.hit,"Pfeil ist am sichtbaren Mittelpunkt nicht bedienbar");
  await page.mouse.dblclick(point.x,point.y);
  await arrow.locator('xpath=self::*[@data-ci-dblclick="true"]').waitFor({timeout:3000});
  const label=paper.getByRole("textbox",{name:"Formbeschriftung",exact:true});
  await label.fill("verstärkt");
  await page.keyboard.press("Escape");
  const body=arrow.locator(".line-label .text-body");
  await body.getByText("verstärkt",{exact:true}).waitFor();
  const position=await arrow.evaluate(el=>{
    const line=el.querySelector("polyline").getBoundingClientRect(),text=el.querySelector(".line-label .text-body").getBoundingClientRect();
    return {dx:Math.abs(line.x+line.width/2-text.x-text.width/2),dy:Math.abs(line.y+line.height/2-text.y-text.height/2),
      vertical:getComputedStyle(el.querySelector(".line-label")).justifyContent};
  });
  assert.ok(position.dx<3&&position.dy<3&&position.vertical==="center",JSON.stringify(position));
  await page.screenshot({path:join(evidence,"06-pfeilbeschriftung.png")});
  console.log("PASS: native Karten-Plus-Verzweigung, zwei neue gebundene Paare, Undo und zentrierte Pfeilbeschriftung");

  await tools(true);
  await nav.getByTitle("Neue Folie",{exact:true}).click();await waitCount(0);
  await title("Diagramm hinzufügen").click();
  await page.getByRole("menu",{name:"Diagrammtyp wählen",exact:true}).getByRole("button",{name:"Punktdiagramm",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Messwert hinzufügen",exact:true});
  await dialog.waitFor();
  const spin=name=>dialog.getByRole("spinbutton",{name,exact:true});
  const ten=spin("X · X Zehner");
  await ten.hover();await page.mouse.wheel(0,-100);
  await page.waitForFunction(()=>document.querySelector('[aria-label="X · X Zehner"][role=spinbutton]')?.getAttribute("aria-valuetext")==="1");
  await spin("X · X Zehntel").press("3");
  await spin("Y · Messwert Einer").press("2");
  await spin("Y · Messwert Zehntel").press("5");
  await dialog.getByRole("combobox",{name:"X · X Einheit direkt wählen",exact:true}).selectOption("s");
  await dialog.getByRole("combobox",{name:"Y · Messwert Einheit direkt wählen",exact:true}).selectOption("g");
  assert.equal(await dialog.locator("[data-measurement-preview]").innerText(),"10,3 s · 2,5 g");
  await page.screenshot({path:join(evidence,"07-messwert-raeder.png")});
  await dialog.getByRole("button",{name:"Übernehmen",exact:true}).click();
  await dialog.getByRole("status").filter({hasText:"10,3 · 2,5 g"}).waitFor();
  // Compatible units convert into the first measurement's established unit.
  await spin("X · X (s) Einer").press("1");
  await dialog.getByRole("button",{name:"Mehr Stellen / Vorzeichen",exact:true}).last().click();
  await spin("Y · Messwert (g) Hunderter").press("2");
  await spin("Y · Messwert (g) Zehner").press("5");
  await dialog.getByRole("combobox",{name:"Y · Messwert (g) Einheit direkt wählen",exact:true}).selectOption("mg");
  assert.equal(await dialog.locator("[data-measurement-preview]").innerText(),"11,3 s · 0,25 g");
  const options=await dialog.getByRole("combobox",{name:"Y · Messwert (g) Einheit direkt wählen",exact:true}).locator("option").evaluateAll(els=>els.map(e=>e.value));
  assert.ok(options.includes("mg")&&!options.includes("cm"));
  await dialog.getByRole("button",{name:"Übernehmen",exact:true}).click();
  await dialog.getByRole("status").filter({hasText:"11,3 · 0,25 g"}).waitFor();
  await dialog.getByRole("button",{name:"Fertig",exact:true}).click();
  await tools(false);
  const chart=paper.locator('[data-kind="chart"]');
  await chart.waitFor();
  assert.equal(await chart.locator('svg[data-chart-type="scatter"] circle').count(),2);
  const id=await chart.getAttribute("data-item");
  await paper.locator('[data-quick-for="'+id+'"]').click();
  await page.getByRole("menu",{name:"Elementaktionen",exact:true}).getByRole("button",{name:"Messwert hinzufügen",exact:true}).click();
  await dialog.waitFor();
  await dialog.getByRole("button",{name:"Fertig",exact:true}).click();
  await page.screenshot({path:join(evidence,"08-messdiagramm.png")});
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  assert.equal(await chart.locator('svg[data-chart-type="scatter"] circle').count(),1);
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  console.log("PASS: Messwerte 10,3 s/2,5 g und 11,3 s/250 mg über Ziffern- und Einheitenrad; Umrechnung, Grafik, Objekt-Plus und Undo");
}
