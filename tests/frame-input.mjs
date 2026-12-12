// Convert each frame's layout coordinates to physical CSS pixels in the top-level viewport.
// Checking the hit target in each frame also catches a real overlay intercepting the input.
export async function framePress(page, locator, touch = false) {
  await locator.waitFor();
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate(
    (el) =>
      new Promise((ok) =>
        requestAnimationFrame(() => requestAnimationFrame(ok)),
      ),
  );
  const element = await locator.elementHandle();
  if (!touch)
    await element.evaluate((el) => {
      // SVG icons inside a button are valid hit targets; require actual trusted
      // pointer and click events on the intended element, not merely its tag.
      window.folioTestHit = { pointer: false, click: false };
      el.addEventListener("pointerdown",(e)=>{
        window.folioTestHit.pointer=e.isTrusted&&el.contains(e.target);
      },{once:true});
      el.addEventListener("click",(e)=>{
        window.folioTestHit.click=e.isTrusted&&el.contains(e.target);
      },{once:true});
    });
  let frame = await element.ownerFrame();
  let pt = await element.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    if (!el.contains(document.elementFromPoint(x, y)))
      throw Error("Bedienelement verdeckt");
    return { x, y };
  });
  while (frame.parentFrame()) {
    const owner = await frame.frameElement();
    pt = await owner.evaluate((el, p) => {
      const r = el.getBoundingClientRect();
      const x = r.x + ((p.x + el.clientLeft) * r.width) / el.offsetWidth,
        y = r.y + ((p.y + el.clientTop) * r.height) / el.offsetHeight;
      if (document.elementFromPoint(x, y) !== el)
        throw Error("Anwendungsrahmen verdeckt");
      return { x, y };
    }, pt);
    await owner.dispose();
    frame = frame.parentFrame();
  }

  if (touch) await page.touchscreen.tap(pt.x, pt.y);
  else {
    await page.mouse.click(pt.x, pt.y);
    const hit = await element.evaluate(async (el) => {
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
      return [window.folioTestHit,el.tagName,document.hasFocus(),innerWidth,innerHeight];
    });
    if (!hit[0]?.pointer || !hit[0]?.click)
      throw Error(
        "Unerwartetes physisches Klickziel " + JSON.stringify({ pt, hit }),
      );
  }
  await element.dispose();
}
