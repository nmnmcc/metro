import { focusMenuEdge } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { fitCommands } from "./overflow.js";
import type { MeasuredCommand, OverflowLayout } from "./overflow.js";

export interface OverflowOptions {
  readonly maxVisible?: number | undefined;
  readonly moreAlways: boolean;
  readonly hasStatus?: boolean;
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
  barElement: HTMLElement | null,
  measure: RefObject<HTMLElement | null>,
  { maxVisible, moreAlways, hasStatus }: OverflowOptions,
): OverflowLayout {
  const [layout, setLayout] = useState<OverflowLayout>({
    start: Number.MAX_SAFE_INTEGER,
    end: Number.MAX_SAFE_INTEGER,
    more: moreAlways,
  });
  const currentLayout = useRef(layout);
  const previouslyFocused = useRef<{ layout: OverflowLayout; element: Element } | null>(null);

  useLayoutEffect(() => {
    const measureElement = measure.current;
    if (!barElement || !measureElement) return;
    const status = hasStatus ? barElement.querySelector(":scope > .metro-app-bar-start > .metro-app-bar-status") : null;
    const update = (): void => {
      const style = getComputedStyle(barElement);
      const available = barElement.clientWidth - pixels(style.paddingInlineStart) - pixels(style.paddingInlineEnd);
      if (available <= 0) return;
      const more = measureElement.querySelector("[data-measure='more']");
      const measureStyle = getComputedStyle(measureElement);
      const gap = pixels(measureStyle.columnGap);
      const statusWidth = status ? status.getBoundingClientRect().width + gap : 0;
      const next = fitCommands({
        available: Math.max(0, available - statusWidth),
        start: measured(measureElement, "start"),
        end: measured(measureElement, "end"),
        pinned: measured(measureElement, "pinned"),
        more: more?.getBoundingClientRect().width ?? 0,
        moreAlways,
        gap,
        maxVisible:
          maxVisible ?? (pixels(measureStyle.getPropertyValue("--metro-app-bar-max-visible").trim()) || Infinity),
      });
      const previous = currentLayout.current;
      if (previous.start === next.start && previous.end === next.end && previous.more === next.more) return;
      const { activeElement } = barElement.ownerDocument;
      previouslyFocused.current =
        activeElement && barElement.contains(activeElement) ? { layout: next, element: activeElement } : null;
      currentLayout.current = next;
      setLayout(next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(barElement);
    observer.observe(measureElement);
    if (status) observer.observe(status);
    // Commands that change without changing the copy's size (a relabel of equal width) are measured too.
    const mutations = new MutationObserver(update);
    mutations.observe(measureElement, { childList: true, subtree: true, characterData: true, attributes: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [barElement, measure, maxVisible, moreAlways, hasStatus]);

  useLayoutEffect(() => {
    const previous = previouslyFocused.current;
    if (previous?.layout !== layout) return;
    previouslyFocused.current = null;
    if (!barElement || barElement.inert || previous.element.isConnected) return;
    const { activeElement, body } = barElement.ownerDocument;
    if (activeElement !== body || !barElement.checkVisibility()) return;
    const menu = barElement.querySelector<HTMLElement>(".metro-app-bar-menu:popover-open");
    if (menu && focusMenuEdge(menu, "first")) return;
    const more = barElement.querySelector<HTMLElement>(".metro-app-bar-more, .metro-app-bar-ellipsis");
    const next =
      more ??
      barElement.querySelector<HTMLElement>(
        ":is(button, a[href]):is(.metro-app-bar-button, .metro-app-bar-nav-item):not(:disabled, [aria-disabled='true'], [inert] *)",
      );
    (next ?? barElement).focus({ preventScroll: true });
  }, [barElement, layout]);

  return layout;
}
