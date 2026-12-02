/** Elements that can take keyboard focus, in document order. */
const focusable =
  "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1']), [contenteditable]:not([contenteditable='false'])";

/** Moves focus to the first focusable descendant, or to `container` itself. */
export function focusInside(container: HTMLElement): void {
  const root = container.getRootNode();
  const scope = root instanceof ShadowRoot ? root : container.ownerDocument;
  for (const element of container.querySelectorAll<HTMLElement>(focusable)) {
    if (element.closest('[inert], [aria-hidden="true"]')) continue;
    element.focus({ preventScroll: true });
    if (scope.activeElement === element) return;
  }
  container.focus({ preventScroll: true });
}

/** A valid `<dashed-ident>` for CSS anchor positioning, derived from a React id. */
export function anchorName(id: string): `--${string}` {
  return `--metro-anchor-${id.replaceAll(/[^\w-]/gu, "")}`;
}

/** A DOM id that is safe in selectors and ARIA references, derived from a React id. */
export function domId(id: string, part: string): string {
  return `metro-${id.replaceAll(/[^\w-]/gu, "")}-${part}`;
}

/** The provider element that frames overlays (the app window), or `null` outside a provider. */
export function providerOf(element: Element | null | undefined): HTMLElement | null {
  return element?.closest<HTMLElement>(".metro-provider:not(.metro-theme-scope)") ?? null;
}

export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The visible part of the app window: the provider's box clipped to the viewport. */
export function screenRect(element: Element | null | undefined): ScreenRect {
  const viewport = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const box = providerOf(element)?.getBoundingClientRect() ?? viewport;
  const left = Math.max(box.left, viewport.left);
  const top = Math.max(box.top, viewport.top);
  const right = Math.min(box.right, viewport.right);
  const bottom = Math.min(box.bottom, viewport.bottom);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/** Resolves when every running animation and transition on `element` (and its subtree) has finished. */
export async function settled(element: Element): Promise<void> {
  await Promise.allSettled(element.getAnimations({ subtree: true }).map((animation) => animation.finished));
}
