import { motionPreference, startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

/** A captured element, ready to fly to its counterpart on the next page. */
export interface ContinuumSnapshot {
  readonly rect: DOMRect;
  readonly html: string;
  readonly style: Readonly<{
    font: string;
    color: string;
    letterSpacing: string;
    lineHeight: string;
    whiteSpace: string;
    direction?: string;
    textAlign?: string;
  }>;
}

const captures = new WeakMap<HTMLElement, () => void>();
const landings = new WeakMap<HTMLElement, () => void>();
const hidden = new WeakMap<HTMLElement, { value: string; priority: string; uses: number }>();

function hide(element: HTMLElement): () => void {
  const { style } = element;
  const before = hidden.get(element) ?? {
    value: style.getPropertyValue("visibility"),
    priority: style.getPropertyPriority("visibility"),
    uses: 0,
  };
  before.uses++;
  hidden.set(element, before);
  style.setProperty("visibility", "hidden", "important");
  return () => {
    before.uses--;
    if (before.uses > 0) return;
    hidden.delete(element);
    if (style.visibility === "hidden" && style.getPropertyPriority("visibility") === "important") {
      style.setProperty("visibility", before.value, before.priority);
    }
  };
}

/**
 * Continuum, part 1: records the selected item's text before the old page leaves. The source element is hidden
 * for the rest of the exit so only its flying copy is seen.
 */
export function captureContinuum(source: Element): ContinuumSnapshot {
  const view = source.ownerDocument.defaultView;
  const computed = view?.getComputedStyle(source);
  const snapshot: ContinuumSnapshot = {
    rect: source.getBoundingClientRect(),
    html: source.innerHTML,
    style: {
      font: computed?.font ?? "",
      color: computed?.color ?? "",
      letterSpacing: computed?.letterSpacing ?? "",
      lineHeight: computed?.lineHeight ?? "",
      whiteSpace: computed?.whiteSpace ?? "nowrap",
      direction: computed?.direction ?? "",
      textAlign: computed?.textAlign ?? "",
    },
  };
  if (view && source instanceof view.HTMLElement && !captures.has(source) && !motionPreference(view)?.matches) {
    captures.set(source, hide(source));
  }
  return snapshot;
}

/**
 * Continuum, part 2: the captured text flies from where it was to `target` (usually the next page's title),
 * scaling from the source font size to the target's. The target is revealed when the flight lands.
 */
export async function landContinuum(
  snapshot: ContinuumSnapshot,
  target: Element,
  options: MotionOptions = {},
): Promise<void> {
  const view = target.ownerDocument.defaultView;
  if (!view || !(target instanceof view.HTMLElement) || options.signal?.aborted || motionPreference(view)?.matches) {
    return;
  }
  landings.get(target)?.();
  const to = target.getBoundingClientRect();
  const from = snapshot.rect;
  const flyer = target.ownerDocument.createElement("div");
  flyer.setAttribute("aria-hidden", "true");
  flyer.inert = true;
  flyer.innerHTML = snapshot.html;
  for (const child of flyer.querySelectorAll("[id]")) child.removeAttribute("id");
  Object.assign(flyer.style, {
    ...snapshot.style,
    position: "fixed",
    inset: "0 auto auto 0",
    width: `${from.width}px`,
    margin: "0",
    pointerEvents: "none",
    zIndex: "2147483647",
    transformOrigin: "0 0",
  });
  (target.closest(".metro-provider") ?? target.ownerDocument.body).append(flyer);
  const scale = to.height / Math.max(1, from.height);
  const reveal = hide(target);
  let playback: MotionPlayback | undefined;
  const dispose = (): void => {
    if (landings.get(target) !== dispose) return;
    landings.delete(target);
    playback?.cancel();
    flyer.remove();
    reveal();
  };
  landings.set(target, dispose);
  try {
    playback = startMotion(
      flyer,
      [
        { transform: `translate(${from.left}px, ${from.top}px) scale(1)`, opacity: 1 },
        {
          transform: `translate(${(from.left + to.left) / 2}px, ${from.top + (to.top - from.top) * 0.35}px) scale(${(1 + scale) / 2})`,
          opacity: 1,
          offset: 0.4,
        },
        { transform: `translate(${to.left}px, ${to.top}px) scale(${scale})`, opacity: 1 },
      ],
      { duration: durations.turnstileIn + 100, easing: curves.exponentialOut, fill: "backwards" },
      options,
    );
    await playback.finished;
  } finally {
    dispose();
  }
}

/** Restores a source hidden by `captureContinuum` (for example, when navigation is canceled). */
export function releaseContinuum(source: Element): void {
  const view = source.ownerDocument.defaultView;
  if (view && source instanceof view.HTMLElement) {
    captures.get(source)?.();
    captures.delete(source);
  }
}
