// Exercise the same direct pointer path as a touch user. Alt makes fixture placement unsnapped.
export async function gesture(p, from, to, modifiers = 1) {
  const s = await p.context().newCDPSession(p);
  try {
    await s.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: from.x, y: from.y, id: 1 }],
      modifiers,
    });
    for (let i = 1; i <= 5; i++)
      await s.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          {
            x: from.x + ((to.x - from.x) * i) / 5,
            y: from.y + ((to.y - from.y) * i) / 5,
            id: 1,
          },
        ],
        modifiers,
      });
    await s.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
      modifiers,
    });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
  } finally {
    await s.detach();
  }
}
export async function objectMenu(p) {
  const edge = p.locator(".paper .frame-edge.top");
  if (await edge.count()) {
    const box = await edge.boundingBox();
    await p.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5, {
      button: "right",
    });
  } else
    await p
      .locator(".paper .element.selected")
      .first()
      .click({ button: "right" });
}
export async function menuAction(p, name) {
  await objectMenu(p);
  await p.getByRole("menu").getByRole("button", { name, exact: true }).click();
}
export async function placeSelected(p, x, y, w, h) {
  const frame = p.locator(".paper .transform-frame"),
    measure = () =>
      frame.evaluate((el) => ({
        x: parseFloat(el.style.left),
        y: parseFloat(el.style.top),
        w: parseFloat(el.style.width),
        h: parseFloat(el.style.height),
        scale:
          el.closest(".slide-surface").getBoundingClientRect().width /
          el.closest(".slide-surface").offsetWidth,
      }));
  async function adjust(selector, compute) {
    const f = await measure(),
      delta = compute(f);
    if (Math.hypot(...delta) < 0.02) return;
    const el = frame.locator(selector),
      r = await el.boundingBox();
    if (!r) throw Error(selector + " fehlt");
    const q = selector.includes("edge") ? 0.3 : 0.5,
      from = { x: r.x + r.width * q, y: r.y + r.height * 0.5 };
    await gesture(p, from, {
      x: from.x + f.scale * delta[0],
      y: from.y + f.scale * delta[1],
    });
  }
  // Shrink at the current position, then move, then grow so controls stay within the slide.
  let f = await measure();
  if (w != null && w < f.w) await adjust("[data-grip=e]", (m) => [w - m.w, 0]);
  if (h != null && h < f.h) await adjust("[data-grip=s]", (m) => [0, h - m.h]);
  if (x != null || y != null)
    await adjust(".frame-edge.top", (m) => [
      (x ?? m.x) - m.x,
      (y ?? m.y) - m.y,
    ]);
  f = await measure();
  if (w != null && w > f.w) await adjust("[data-grip=e]", (m) => [w - m.w, 0]);
  if (h != null && h > f.h) await adjust("[data-grip=s]", (m) => [0, h - m.h]);
}
export async function turnSelected(p, degrees, snap = false) {
  const f = p.locator(".paper .transform-frame"),
    g = await f.getByTitle(/Ziehen zum Drehen/).boundingBox(),
    r = await f.boundingBox(),
    cx = r.x + r.width / 2,
    cy = r.y + r.height / 2,
    x = g.x + g.width / 2,
    y = g.y + g.height / 2,
    dx = x - cx,
    dy = y - cy,
    rad = (degrees * Math.PI) / 180;
  await gesture(
    p,
    { x, y },
    {
      x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: cy + dx * Math.sin(rad) + dy * Math.cos(rad),
    },
    snap ? 0 : 1,
  );
}
