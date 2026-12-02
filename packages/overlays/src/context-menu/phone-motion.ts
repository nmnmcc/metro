import { run, startMotion } from "@nmnmcc/metro-motion";

import { providerOf, screenRect } from "../shared/dom.js";
import { exponentialInOut } from "../shared/easing.js";

/** The page behind a phone context menu shrinks to 94% and fades 30% toward the canvas over 420 ms. */
const pageZoomMotion = {
  scale: 0.94,
  shade: 0.3,
  duration: 420,
} as const;

/** The menu grows across the inline axis for 300 ms, then opens down until 420 ms. */
const unfoldDuration = 420;
const unfoldSplit = 300 / unfoldDuration;

/**
 * Phone context menu entrance: a thin bar grows across the window from the start edge, then the items unfold from
 * the top edge; the edge rule on the far side appears as the unfold completes.
 */
export async function unfoldMenu(
  menu: HTMLElement,
  list: HTMLElement,
  farEdge: HTMLElement | null,
  signal: AbortSignal,
): Promise<void> {
  const timing = { duration: unfoldDuration, easing: "linear" } as const;
  const options = { signal };
  await Promise.all([
    run(menu, [{ scale: "0 1" }, { scale: "1 1", offset: unfoldSplit }, { scale: "1 1" }], timing, options),
    run(list, [{ scale: "1 0" }, { scale: "1 0", offset: unfoldSplit }, { scale: "1 1" }], timing, options),
    farEdge
      ? run(
          farEdge,
          [
            { opacity: 0 },
            { opacity: 0, offset: 409.9 / unfoldDuration },
            { opacity: 1, offset: 410 / unfoldDuration },
            { opacity: 1 },
          ],
          timing,
          options,
        )
      : Promise.resolve(),
  ]);
}

/** Copies an element and its computed styles, so it looks identical outside its original ancestors. */
function lift(owner: HTMLElement): HTMLElement {
  const copy = owner.cloneNode(true);
  if (!(copy instanceof HTMLElement)) throw new TypeError("The context menu owner must be an HTML element.");
  const sources = [owner, ...owner.querySelectorAll<HTMLElement | SVGElement>("*")];
  const targets = [copy, ...copy.querySelectorAll<HTMLElement | SVGElement>("*")];
  sources.forEach((source, index) => {
    const target = targets[index];
    if (!target) return;
    const computed = getComputedStyle(source);
    target.style.cssText = Array.from(computed, (name) => `${name}:${computed.getPropertyValue(name)}`).join(";");
    target.removeAttribute("id");
    target.removeAttribute("name");
    if (target.matches("a, button, input, select, textarea, [tabindex], [contenteditable]"))
      target.setAttribute("tabindex", "-1");
  });
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  copy.classList.add("metro-context-menu-lifted");
  return copy;
}

export interface PageZoom {
  /** The owner's original viewport rectangle, before its app layer scales. */
  readonly ownerBox: DOMRect | undefined;
  /** Shows the owner again in place (call before focus returns to it). */
  reveal(): void;
  /** Retakes the page from its current scale if the menu reopens during exit. */
  resume(): boolean;
  /** Zooms the page back in, then removes the shade and the lifted owner. */
  release(): Promise<void>;
  /** Restores the page at once, including when the menu unmounts. */
  dispose(): void;
}

/**
 * Phone context menu backdrop: the page zooms out about the window center and fades toward the canvas, while the
 * owner stays at full size and full brightness above the shade. A transparent shade always covers the page so a tap
 * outside the menu only closes it.
 */
export function zoomOutPage(
  owner: HTMLElement | null,
  host: HTMLElement,
  { zoom, dim, animateEnter }: { zoom: boolean; dim: boolean; animateEnter: boolean },
): PageZoom {
  const screen = screenRect(owner ?? host);
  const box = owner?.getBoundingClientRect();
  const centerX = screen.left + screen.width / 2;
  const centerY = screen.top + screen.height / 2;
  const timing: KeyframeAnimationOptions = {
    duration: pageZoomMotion.duration,
    easing: exponentialInOut(2),
    fill: "forwards",
  };
  const document = host.ownerDocument;
  const preference = document.defaultView?.matchMedia("(prefers-reduced-motion: reduce)");
  const provider = providerOf(owner ?? host);
  const layers =
    zoom && !preference?.matches && provider
      ? Array.from(provider.children).filter(
          (child): child is HTMLElement =>
            child instanceof HTMLElement && !child.classList.contains("metro-portal-host"),
        )
      : [];
  const origins = layers.map((layer) => layer.style.transformOrigin);
  const shade = document.createElement("div");
  shade.className = "metro-context-menu-shade";
  shade.setAttribute("aria-hidden", "true");
  Object.assign(shade.style, {
    left: `${screen.left}px`,
    top: `${screen.top}px`,
    width: `${screen.width}px`,
    height: `${screen.height}px`,
  });
  host.append(shade);
  const lifted = owner && box ? lift(owner) : null;
  if (lifted && box)
    Object.assign(lifted.style, {
      position: "fixed",
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      right: "auto",
      bottom: "auto",
      margin: "0",
      boxSizing: "border-box",
      transition: "none",
      animation: "none",
      zIndex: "calc(var(--metro-z-system) + 1)",
      pointerEvents: "none",
    });
  if (lifted) host.append(lifted);
  const visibility = owner?.style.visibility ?? "";
  if (owner) owner.style.visibility = "hidden";
  const play = (open: boolean, duration: number) => {
    const options = { ...timing, duration };
    const sized = layers.map((layer) =>
      startMotion(
        layer,
        open ? [{ scale: "1" }, { scale: pageZoomMotion.scale }] : [{ scale: pageZoomMotion.scale }, { scale: "1" }],
        options,
      ),
    );
    if (dim)
      sized.push(
        startMotion(
          shade,
          open
            ? [{ opacity: 0 }, { opacity: pageZoomMotion.shade }]
            : [{ opacity: pageZoomMotion.shade }, { opacity: 0 }],
          options,
        ),
      );
    return sized;
  };
  for (const layer of layers) {
    const layerBox = layer.getBoundingClientRect();
    layer.style.transformOrigin = `${centerX - layerBox.left}px ${centerY - layerBox.top}px`;
  }
  let animations = play(true, animateEnter ? pageZoomMotion.duration : 0);
  const stopZoom = (): void => {
    layers.forEach((layer, index) => {
      animations[index]?.cancel();
      layer.style.transformOrigin = origins[index] ?? "";
    });
    layers.length = 0;
  };
  const onPreferenceChange = (event: MediaQueryListEvent): void => {
    if (event.matches) stopZoom();
  };
  if (layers.length > 0) preference?.addEventListener("change", onPreferenceChange);

  let revealed = false;
  let disposed = false;
  const reveal = (): void => {
    if (revealed) return;
    revealed = true;
    if (owner) owner.style.visibility = visibility;
  };
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    reveal();
    preference?.removeEventListener("change", onPreferenceChange);
    stopZoom();
    for (const animation of animations) animation.cancel();
    shade.remove();
    lifted?.remove();
  };
  return {
    ownerBox: box,
    reveal,
    dispose,
    resume() {
      if (disposed) return false;
      if (!revealed) return true;
      revealed = false;
      if (owner) owner.style.visibility = "hidden";
      const opening = play(true, pageZoomMotion.duration);
      for (const animation of animations) animation.cancel();
      animations = opening;
      return true;
    },
    async release() {
      if (disposed) return;
      reveal();
      const closing = play(false, pageZoomMotion.duration);
      for (const animation of animations) animation.cancel();
      animations = closing;
      await Promise.all(closing.map((animation) => animation.finished));
      if (animations === closing) dispose();
    },
  };
}
