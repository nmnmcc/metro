import { flushSync } from "react-dom";

function collectionItems(root: HTMLElement): Map<string, HTMLElement> {
  const result = new Map<string, HTMLElement>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-metro-motion-item]")) {
    const id = element.getAttribute("data-metro-motion-item");
    if (id !== null) result.set(id, element);
  }
  return result;
}

export function animateCollectionChange(root: HTMLElement | null, update: () => void): void {
  if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }

  const previous = collectionItems(root);
  const bounds = new Map(Array.from(previous, ([id, element]) => [id, element.getBoundingClientRect()]));
  flushSync(update);
  const next = collectionItems(root);
  const duration = 180;
  const timing = { duration, easing: "cubic-bezier(.18,.78,.22,1)" };
  for (const [id, element] of next) {
    const before = bounds.get(id);
    const rect = element.getBoundingClientRect();
    if (!before) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      continue;
    }
    const x = before.left - rect.left;
    const y = before.top - rect.top;
    if (x || y) element.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], timing);
  }
  for (const [id, element] of previous) {
    const rect = bounds.get(id);
    if (!rect || next.has(id) || rect.width === 0 || rect.height === 0) continue;
    const clone = element.cloneNode(true);
    if (!(clone instanceof HTMLElement)) continue;
    clone.removeAttribute("id");
    for (const child of clone.querySelectorAll("[id]")) child.removeAttribute("id");
    clone.inert = true;
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      pointerEvents: "none",
      zIndex: "2",
    });
    (root.closest(".metro-provider") ?? document.body).append(clone);
    const animation = clone.animate([{ opacity: 1 }, { opacity: 0 }], timing);
    void animation.finished.then(
      () => clone.remove(),
      () => clone.remove(),
    );
  }
}
