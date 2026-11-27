import { ignoreResult, readingOrder, inlineSign, run, startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

export interface EnterOptions extends MotionOptions {
  /** Distance new content travels against the reading direction (CSS px). Metro uses 100px for pages, 40px for content. */
  offset?: number;
  /** Delay between successive elements, in reading order. */
  stagger?: number;
}

function enter(elements: Iterable<Element>, offset: number, stagger: number, options: MotionOptions): Promise<void> {
  const ordered = readingOrder(elements);
  return Promise.all(
    ordered.map((element, index) =>
      run(
        element,
        [
          { opacity: 0, translate: `${offset * inlineSign(element)}px 0` },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: durations.enter, easing: curves.decelerate, delay: index * stagger, fill: "backwards" },
        options,
      ),
    ),
  ).then(ignoreResult);
}

/** A new page appears: its areas slide in against the reading direction, in reading order (METRO.md §8). */
export function enterPage(
  elements: Iterable<Element>,
  { offset = 100, stagger = 83, ...options }: EnterOptions = {},
): Promise<void> {
  return enter(elements, offset, stagger, options);
}

/** New content replaces content inside a page. */
export function enterContent(
  elements: Iterable<Element>,
  { offset = 40, stagger = 0, ...options }: EnterOptions = {},
): Promise<void> {
  return enter(elements, offset, stagger, options);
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

/** Supporting element appears or hides: a light fade (METRO.md §8). */
export function fadeIn(element: Element, options: MotionOptions = {}): Promise<void> {
  return run(
    element,
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: durations.standard, easing: curves.linear },
    options,
  );
}

export function fadeOut(element: Element, options: MotionOptions = {}): Promise<void> {
  return run(
    element,
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: durations.quick, easing: curves.linear, fill: "forwards" },
    options,
  );
}

/** Two containers swap: outgoing fades out while incoming fades in. */
export function crossFade(incoming: Element, outgoing: Element, options: MotionOptions = {}): Promise<void> {
  return Promise.all([fadeIn(incoming, options), fadeOut(outgoing, options)]).then(ignoreResult);
}

export type Edge = "top" | "bottom" | "start" | "end";

function edgeOffset(element: Element, edge: Edge, distance: string): string {
  if (edge === "top") return `0 -${distance}`;
  if (edge === "bottom") return `0 ${distance}`;
  const sign = (edge === "start" ? -1 : 1) * inlineSign(element);
  return `${sign < 0 ? "-" : ""}${distance} 0`;
}

/** Starts an edge panel's slide and reports whether it reaches its destination. */
export function startPanelMotion(
  element: Element,
  edge: Edge,
  open: boolean,
  options: MotionOptions = {},
): MotionPlayback {
  const rest = { translate: "0 0" };
  const outside = { translate: edgeOffset(element, edge, "100%") };
  return startMotion(
    element,
    open ? [outside, rest] : [rest, outside],
    open
      ? { duration: 550, easing: curves.decelerate }
      : { duration: durations.standard, easing: curves.accelerate, fill: "forwards" },
    options,
  );
}

/** An app bar, edge panel or warning bar enters through the edge it is attached to (METRO.md §8). */
export async function showPanel(element: Element, edge: Edge, options: MotionOptions = {}): Promise<void> {
  await startPanelMotion(element, edge, true, options).finished;
}

/** The panel leaves through the same edge. */
export async function hidePanel(element: Element, edge: Edge, options: MotionOptions = {}): Promise<void> {
  await startPanelMotion(element, edge, false, options).finished;
}

/** A flyout, popup or hint opens near its anchor: a short slide from the anchor side plus fade. */
export function showPopup(
  element: Element,
  from: "top" | "bottom" | "start" | "end" = "bottom",
  options: MotionOptions = {},
): Promise<void> {
  return run(
    element,
    [
      { opacity: 0, translate: edgeOffset(element, from, "0.75rem") },
      { opacity: 1, translate: "0 0" },
    ],
    { duration: durations.standard, easing: curves.decelerate },
    options,
  );
}

/** The popup closes with a quick fade. */
export function hidePopup(element: Element, options: MotionOptions = {}): Promise<void> {
  return fadeOut(element, options);
}
