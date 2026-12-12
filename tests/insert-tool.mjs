/** Open the actual visible disclosure controls before clicking a secondary
 * insert tool. Never force-click a hidden button or change application state. */
export async function revealInsertTool(locator){
  await locator.waitFor({state:"attached"});
  for(let n=0;n<6;n++){
    const parent=locator.locator("xpath=ancestor::details[not(@open)][last()]");
    if(!await parent.count())return locator;
    await parent.locator(":scope > summary").click();
  }
  throw Error("Einfügegruppe konnte nicht geöffnet werden");
}
export async function clickInsertTool(locator){await (await revealInsertTool(locator)).click();}
