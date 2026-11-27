import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";
import { fitCommands } from "./overflow.js";
import type { MeasuredCommand, OverflowLayout } from "./overflow.js";

export interface OverflowOptions {
  readonly maxVisible?: number | undefined;
  readonly moreAlways: boolean;
}

/** A computed length in CSS px (`0` for `normal` and other keywords). */
function pixels(value: string): number {
  const number = Number(value.endsWith("px") ? value.slice(0, -2) : value);
  return Number.isFinite(number) ? number : 0;
}

function measured(root: Element, group: string): MeasuredCommand[] {
  return Array.from(root.querySelector(`[data-measure='${group}']`)?.children ?? [], (item) => ({
    width: item.getBoundingClientRect().width,
    separator: item instanceof HTMLElement && item.dataset["separator"] !== undefined,
  }));
}

/**
 * Measures a bar's commands (in an inert copy laid out at natural size) against the bar's content box with a
 * ResizeObserver (and a MutationObserver for changed commands), and returns how many start and end commands stay in the bar.
 */
export function useOverflow(
  bar: RefObject<HTMLElement | null>,
  measure: RefObject<HTMLElement | null>,
  { maxVisible, moreAlways }: OverflowOptions,
): OverflowLayout {
  const [layout, setLayout] = useState<OverflowLayout>({
    start: Number.MAX_SAFE_INTEGER,
    end: Number.MAX_SAFE_INTEGER,
    more: moreAlways,
  });

  useLayoutEffect(() => {
    const barElement = bar.current;
    const measureElement = measure.current;
    if (!barElement || !measureElement) return;
    const update = (): void => {
      const style = getComputedStyle(barElement);
      const available = barElement.clientWidth - pixels(style.paddingInlineStart) - pixels(style.paddingInlineEnd);
      if (available <= 0) return;
      const more = measureElement.querySelector("[data-measure='more']");
      const next = fitCommands({
        available,
        start: measured(measureElement, "start"),
        end: measured(measureElement, "end"),
        pinned: measured(measureElement, "pinned"),
        more: more?.getBoundingClientRect().width ?? 0,
        moreAlways,
        gap: pixels(getComputedStyle(measureElement).columnGap),
        ...(maxVisible === undefined ? {} : { maxVisible }),
      });
      setLayout((previous) =>
        previous.start === next.start && previous.end === next.end && previous.more === next.more ? previous : next,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(barElement);
    observer.observe(measureElement);
    // Commands that change without changing the copy's size (a relabel of equal width) are measured too.
    const mutations = new MutationObserver(update);
    mutations.observe(measureElement, { childList: true, subtree: true, characterData: true, attributes: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [bar, measure, maxVisible, moreAlways]);

  return layout;
}
