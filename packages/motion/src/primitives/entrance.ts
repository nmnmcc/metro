import { groupMotion, ignoreResult, readingOrder, inlineSign, run, startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

export interface EnterOptions extends MotionOptions {
  /**
   * Distance new content travels against the reading direction (CSS px). Metro uses 100 px for pages, 40 px for
   * content.
   */
  offset?: number;
  /** Delay between successive elements, in reading order. */
  stagger?: number;
}

/** The longest total stagger, so a long page does not keep its last areas waiting. */
const maxStagger = 333;

function enter(
  elements: Iterable<Element>,
  offset: number,
  stagger: number,
  fade: KeyframeAnimationOptions,
  move: KeyframeAnimationOptions,
  options: MotionOptions,
): Promise<void> {
  const ordered = readingOrder(elements);
  return Promise.all(
    ordered.map((element, index) => {
      const delay = Math.min(index * stagger, maxStagger);
      return groupMotion([
        startMotion(element, [{ opacity: 0 }, { opacity: 1 }], { ...fade, delay, fill: "backwards" }, options),
        startMotion(
          element,
          [{ translate: `${offset * inlineSign(element)}px 0` }, { translate: "0 0" }],
          { ...move, delay, fill: "backwards" },
          options,
        ),
      ]).finished;
    }),
  ).then(ignoreResult);
}

/** New page areas enter in reading order, sliding against the reading direction. */
export function enterPage(
  elements: Iterable<Element>,
  { offset = 100, stagger = durations.pageStagger, ...options }: EnterOptions = {},
): Promise<void> {
  const timing = { duration: durations.enter, easing: curves.decelerate };
  return enter(elements, offset, stagger, timing, timing, options);
}

/** New content replaces content inside a page: a short fade while it slides against the reading direction. */
export function enterContent(
  elements: Iterable<Element>,
  { offset = 40, stagger = 0, ...options }: EnterOptions = {},
): Promise<void> {
  return enter(
    elements,
    offset,
    stagger,
    { duration: durations.contentFade, easing: curves.linear },
    { duration: durations.contentMove, easing: curves.decelerate },
    options,
  );
}

/** Outgoing page or content fades out quickly. */
export function exit(elements: Iterable<Element>, options: MotionOptions = {}): Promise<void> {
  return Promise.all(
    Array.from(elements, (element) =>
      run(
        element,
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: durations.quick, easing: curves.linear, fill: "forwards" },
        options,
      ),
    ),
  ).then(ignoreResult);
}

/** Fade a supporting part when it appears or hides. */
export function fadeIn(element: Element, options: MotionOptions = {}): Promise<void> {
  return run(
    element,
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: durations.fadeIn, easing: curves.linear, fill: "backwards" },
    options,
  );
}

/** Fade a supporting part out quickly. It keeps zero opacity after the fade. */
export function fadeOut(element: Element, options: MotionOptions = {}): Promise<void> {
  return run(
    element,
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: durations.quick, easing: curves.linear, fill: "forwards" },
    options,
  );
}

/** Two containers swap: outgoing fades out while incoming fades in, over the same quick time. */
export function crossFade(incoming: Element, outgoing: Element, options: MotionOptions = {}): Promise<void> {
  const timing = { duration: durations.quick, easing: curves.linear };
  return Promise.all([
    run(incoming, [{ opacity: 0 }, { opacity: 1 }], { ...timing, fill: "backwards" }, options),
    run(outgoing, [{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: "forwards" }, options),
  ]).then(ignoreResult);
}

/** The edge a panel or popup moves through. `start` and `end` follow the writing direction. */
export type Edge = "top" | "bottom" | "start" | "end";

function edgeOffset(element: Element, edge: Edge, distance: string): string {
  if (edge === "top") return `0 -${distance}`;
  if (edge === "bottom") return `0 ${distance}`;
  const sign = (edge === "start" ? -1 : 1) * inlineSign(element);
  return `${sign < 0 ? "-" : ""}${distance} 0`;
}

/**
 * Starts a slide through `edge` and reports whether it reaches its destination. Bars on the top or bottom edge take
 * 367 ms; side panels take 550 ms. Both directions use the decelerate curve.
 */
export function startPanelMotion(
  element: Element,
  edge: Edge,
  open: boolean,
  options: MotionOptions = {},
): MotionPlayback {
  const rest = { translate: "0 0" };
  const outside = { translate: edgeOffset(element, edge, "100%") };
  const duration = edge === "top" || edge === "bottom" ? durations.edge : durations.panel;
  return startMotion(
    element,
    open ? [outside, rest] : [rest, outside],
    { duration, easing: curves.decelerate, fill: open ? "backwards" : "forwards" },
    options,
  );
}

/** An app bar, edge panel or warning bar enters through the edge it is attached to. */
export async function showPanel(element: Element, edge: Edge, options: MotionOptions = {}): Promise<void> {
  await startPanelMotion(element, edge, true, options).finished;
}

/** The panel leaves through the same edge. */
export async function hidePanel(element: Element, edge: Edge, options: MotionOptions = {}): Promise<void> {
  await startPanelMotion(element, edge, false, options).finished;
}

/**
 * A flyout, popup or hint opens near its anchor: it slides from the anchor side while it fades in quickly.
 */
export async function showPopup(
  element: Element,
  from: "top" | "bottom" | "start" | "end" = "bottom",
  options: MotionOptions = {},
): Promise<void> {
  await groupMotion([
    startMotion(
      element,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: durations.popupFade, easing: curves.linear, fill: "backwards" },
      options,
    ),
    startMotion(
      element,
      [{ translate: edgeOffset(element, from, "0.75rem") }, { translate: "0 0" }],
      { duration: durations.popupMove, easing: curves.decelerate, fill: "backwards" },
      options,
    ),
  ]).finished;
}

/** The popup closes with a very short fade. */
export function hidePopup(element: Element, options: MotionOptions = {}): Promise<void> {
  return run(
    element,
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: durations.popupFade, easing: curves.linear, fill: "forwards" },
    options,
  );
}
