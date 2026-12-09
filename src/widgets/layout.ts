import { useLayoutEffect, useRef, useState } from "react";
// Measure projected CSS pixels, including the surrounding slide's fit/zoom transform.
export function useWidgetBounds() {
  const ref = useRef<HTMLDivElement>(null),
    [bounds, set] = useState({ width: 0, height: 0, scale: 1 });
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => {
      const w = node.offsetWidth,
        h = node.offsetHeight;
      const surface = node.closest<HTMLElement>(".slide-surface");
      const scale = surface
        ? surface.getBoundingClientRect().width / surface.offsetWidth
        : 1;
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      set((old) =>
        old.width === width && old.height === height && old.scale === scale
          ? old
          : { width, height, scale },
      );
    };
    const ro = new ResizeObserver(measure);
    for (
      let parent: HTMLElement | null = node;
      parent;
      parent = parent.parentElement
    )
      ro.observe(parent);
    measure();
    return () => ro.disconnect();
  }, []);
  return { ref, ...bounds };
}
