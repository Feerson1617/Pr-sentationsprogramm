// The browser's scroll extent includes the actual font, wrapped lines and cell padding.
export function textClipped(element: HTMLElement) {
  return (
    !!element.textContent?.trim() &&
    (element.scrollHeight > element.clientHeight + 1 ||
      element.scrollWidth > element.clientWidth + 1)
  );
}
// A short single line can have a scroll height a few pixels above its intrinsic line box.
export function captionClipped(body: HTMLElement) {
  const box = body.parentElement;
  return (
    !!box &&
    !!body.textContent?.trim() &&
    (body.scrollHeight > box.clientHeight + 1 ||
      body.scrollWidth > box.clientWidth + 1)
  );
}
export function clippedCells(grid: HTMLElement) {
  return Array.from(grid.querySelectorAll<HTMLElement>("[data-cell]")).filter(
    (cell) => !cell.querySelector("textarea") && textClipped(cell),
  );
}
