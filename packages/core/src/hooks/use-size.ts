import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Observes an element's content-box size. */
export function useSize(ref: RefObject<Element | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Measure before the first paint, so layout that depends on the size never flashes at size 0.
    const initial = element.getBoundingClientRect();
    const scale = element instanceof HTMLElement && element.offsetWidth > 0 ? initial.width / element.offsetWidth : 1;
    const style = getComputedStyle(element);
    const width =
      initial.width / scale -
      Number.parseFloat(style.paddingInlineStart) -
      Number.parseFloat(style.paddingInlineEnd) -
      Number.parseFloat(style.borderInlineStartWidth) -
      Number.parseFloat(style.borderInlineEndWidth);
    const height =
      initial.height / scale -
      Number.parseFloat(style.paddingBlockStart) -
      Number.parseFloat(style.paddingBlockEnd) -
      Number.parseFloat(style.borderBlockStartWidth) -
      Number.parseFloat(style.borderBlockEndWidth);
    setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentBoxSize[0];
      if (!box) return;
      setSize((previous) =>
        previous.width === box.inlineSize && previous.height === box.blockSize
          ? previous
          : { width: box.inlineSize, height: box.blockSize },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
