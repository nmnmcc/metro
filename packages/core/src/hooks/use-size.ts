import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

/** An element's content-box size in CSS px, before transforms. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Reads a resolved length such as `12.5px`. Computed padding and border widths always resolve to px. */
function px(value: string): number {
  return Number(value.replace(/px$/u, "")) || 0;
}

/** Measures the content box now, removing any transform scale from ancestors. */
function measure(element: Element): Size {
  const bounds = element.getBoundingClientRect();
  const scale = element instanceof HTMLElement && element.offsetWidth > 0 ? bounds.width / element.offsetWidth : 1;
  const style = getComputedStyle(element);
  return {
    width:
      bounds.width / scale -
      px(style.paddingInlineStart) -
      px(style.paddingInlineEnd) -
      px(style.borderInlineStartWidth) -
      px(style.borderInlineEndWidth),
    height:
      bounds.height / scale -
      px(style.paddingBlockStart) -
      px(style.paddingBlockEnd) -
      px(style.borderBlockStartWidth) -
      px(style.borderBlockEndWidth),
  };
}

/**
 * Observes an element's content-box size with a `ResizeObserver`. Returns `0 × 0` until the element mounts. The
 * first size is measured before paint, so layout that depends on it never flashes at size 0.
 */
export function useSize(ref: RefObject<Element | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = (width: number, height: number): void =>
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
    const initial = measure(element);
    update(initial.width, initial.height);
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentBoxSize[0];
      if (box) update(box.inlineSize, box.blockSize);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
