import { useLayoutEffect, useRef, useState } from "react";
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

const empty: Size = { width: 0, height: 0 };

/** Reads layout dimensions without using a transformed bounding rectangle. */
function measure(element: Element): Size {
  const view = element.ownerDocument.defaultView;
  if (!view) return empty;
  if (element instanceof view.SVGGraphicsElement && element.ownerSVGElement) {
    if (element.getClientRects().length === 0) return empty;
    const { width, height } = element.getBBox();
    return { width, height };
  }
  const style = view.getComputedStyle(element);
  return {
    width: Math.max(0, element.clientWidth - px(style.paddingLeft) - px(style.paddingRight)),
    height: Math.max(0, element.clientHeight - px(style.paddingTop) - px(style.paddingBottom)),
  };
}

/**
 * Observes an element's content-box size with a `ResizeObserver`. Returns `0 × 0` until the element mounts. The
 * first size is measured before paint, so layout that depends on it never flashes at size 0.
 */
export function useSize(ref: RefObject<Element | null>): Size {
  const [size, setSize] = useState<Size>(empty);
  const observation = useRef<{ element: Element; observer: ResizeObserver } | null>(null);
  useLayoutEffect(
    () => () => {
      observation.current?.observer.disconnect();
      observation.current = null;
    },
    [],
  );
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === (observation.current?.element ?? null)) return;
    observation.current?.observer.disconnect();
    observation.current = null;
    const update = (width: number, height: number): void =>
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
    if (!element) {
      update(0, 0);
      return;
    }
    const initial = measure(element);
    update(initial.width, initial.height);
    const observer = new ResizeObserver(([entry]) => {
      if (entry && observation.current?.observer === observer)
        update(entry.contentRect.width, entry.contentRect.height);
    });
    observation.current = { element, observer };
    observer.observe(element);
  });
  return size;
}
