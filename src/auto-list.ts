// Convert only the isolated marker immediately before a collapsed caret at paragraph start.
export function startList(root: HTMLElement) {
  const sel = root.ownerDocument.getSelection();
  if (!sel?.isCollapsed || !sel.rangeCount) return false;
  const caret = sel.getRangeAt(0),
    end = caret.startContainer,
    element = end.nodeType === 1 ? (end as Element) : end.parentElement;
  if (!element || !root.contains(element) || element.closest("li"))
    return false;
  const block = element.closest("div,p");
  const line = block && root.contains(block) ? block : root;
  const r = caret.cloneRange();
  r.selectNodeContents(line);
  r.setEnd(end, caret.startOffset);
  const fragment = r.cloneContents();
  if (fragment.querySelector("br,div,p,ul,ol") || r.toString() !== "-")
    return false;
  sel.removeAllRanges();
  sel.addRange(r);
  document.execCommand("delete");
  document.execCommand("insertUnorderedList");
  return true;
}
