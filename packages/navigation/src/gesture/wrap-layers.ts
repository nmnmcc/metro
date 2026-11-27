import { isRtl } from "./scroller.js";

const refresh = new WeakMap<HTMLElement, () => void>();

/** Updates the visual wrap in the same frame as an instant rebase. */
export function refreshWrapLayers(scroller: HTMLElement): void {
  refresh.get(scroller)?.();
}

/** Uses empty snap slots to move each live panel around the seam without mounting a second copy. */
export function bindWrapLayers(scroller: HTMLElement): () => void {
  const sign = isRtl(scroller) ? -1 : 1;
  const initial = sign * scroller.scrollLeft;
  const view = scroller.getBoundingClientRect();
  const copies = new Map<string, number[]>();
  const layers = [];
  for (const slot of scroller.querySelectorAll<HTMLElement>(":scope > [data-metro-slot]")) {
    const key = slot.dataset["metroSlot"];
    if (key === undefined) continue;
    const rect = slot.getBoundingClientRect();
    const center = initial + (sign < 0 ? view.right - rect.right : rect.left - view.left) + rect.width / 2;
    const layer = slot.querySelector<HTMLElement>(":scope > [data-metro-wrap-layer]");
    if (layer) {
      layers.push({ key, layer, center, shift: 0 });
    } else {
      const list = copies.get(key) ?? [];
      list.push(center);
      copies.set(key, list);
    }
  }

  const wrapped = layers.flatMap((item) => {
    const centers = copies.get(item.key);
    return centers ? [{ ...item, centers }] : [];
  });
  const update = (): void => {
    const middle = sign * scroller.scrollLeft + view.width / 2;
    for (const item of wrapped) {
      // Switch to a copy while both appearances are still offscreen whenever there is room between them.
      let nearest = item.center;
      for (const center of item.centers) {
        if (Math.abs(center - middle) < Math.abs(nearest - middle)) nearest = center;
      }
      const shift = (nearest - item.center) * sign;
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
