import { forwardScroll, isRtl } from "./scroller.js";

interface Slot {
  readonly start: number;
  readonly width: number;
}

const refresh = new WeakMap<HTMLElement, () => void>();

/** Updates the visual wrap in the same frame as an instant rebase. */
export function refreshWrapLayers(scroller: HTMLElement): void {
  refresh.get(scroller)?.();
}

/** Uses empty snap slots to move each live panel around the seam without mounting a second copy. */
export function bindWrapLayers(scroller: HTMLElement): () => void {
  const rtl = isRtl(scroller);
  const initial = forwardScroll(scroller, "x");
  const view = scroller.getBoundingClientRect();
  const copies = new Map<string, Slot[]>();
  const layers = [];
  for (const slot of scroller.querySelectorAll<HTMLElement>(":scope > [data-metro-slot]")) {
    const key = slot.dataset["metroSlot"];
    if (key === undefined) continue;
    const rect = slot.getBoundingClientRect();
    const start = initial + (rtl ? view.right - rect.right : rect.left - view.left);
    const layer = slot.querySelector<HTMLElement>(":scope > [data-metro-wrap-layer]");
    if (layer) {
      layers.push({ key, layer, start, shift: 0 });
    } else {
      const list = copies.get(key) ?? [];
      list.push({ start, width: rect.width });
      copies.set(key, list);
    }
  }

  const wrapped = layers.filter(({ key }) => copies.has(key));
  const update = (): void => {
    const start = forwardScroll(scroller, "x");
    const end = start + scroller.clientWidth;
    for (const item of wrapped) {
      const copy = copies.get(item.key)?.find((slot) => slot.start < end && slot.start + slot.width > start);
      const shift = copy ? (copy.start - item.start) * (rtl ? -1 : 1) : 0;
      if (shift === item.shift) continue;
      item.shift = shift;
      if (shift) item.layer.style.setProperty("--metro-wrap-shift", `${shift}px`);
      else item.layer.style.removeProperty("--metro-wrap-shift");
    }
  };
  refresh.set(scroller, update);
  scroller.addEventListener("scroll", update, { passive: true });
  update();
  return () => {
    scroller.removeEventListener("scroll", update);
    refresh.delete(scroller);
    for (const { layer } of wrapped) layer.style.removeProperty("--metro-wrap-shift");
  };
}
