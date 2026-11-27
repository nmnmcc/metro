import type { RefObject } from "react";

/** A `RichTextOverflow` region that continues a `RichText`: its ref, or its `id`. */
export type RichTextRegion = RefObject<HTMLElement | null> | string;

/** Layout state reported to a box after every flow. */
export interface OverflowState {
  /** Content continues past this box. */
  readonly overflowing: boolean;
  /** This box ends the chain and its text was cut. */
  readonly trimmed: boolean;
}

/** A mounted `RichTextOverflow`, as seen by the `RichText` that feeds it. */
export interface OverflowRegion {
  readonly root: HTMLElement;
  readonly content: HTMLElement;
  maxLines: number;
  report(state: OverflowState): void;
}

const regions = new Map<HTMLElement, OverflowRegion & { id: string }>();
const listeners = new Set<() => void>();

/** Tells each `RichText` to re-resolve its regions after a registration or layout option changes. */
function regionsChanged(): void {
  for (const listener of listeners) listener();
}

/** Registers a mounted `RichTextOverflow`. Returns the unregister function. */
export function registerRegion(box: Omit<OverflowRegion, "maxLines">): () => void {
  const region = { ...box, id: box.root.id, maxLines: 0 };
  regions.set(region.root, region);
  regionsChanged();
  return () => {
    if (regions.get(region.root) === region) regions.delete(region.root);
    regionsChanged();
  };
}

/** Refreshes layout and reading order without releasing a mounted region. */
export function updateRegion(root: HTMLElement, id: string, maxLines: number): void {
  const region = regions.get(root);
  if (!region || (region.id === id && region.maxLines === maxLines)) return;
  region.id = id;
  region.maxLines = maxLines;
  regionsChanged();
}

/** Subscribes to region registration changes. */
export function subscribeRegions(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The mounted region a ref or id points at. */
export function resolveRegion(region: RichTextRegion, from: Node): OverflowRegion | undefined {
  if (typeof region !== "string") return region.current ? regions.get(region.current) : undefined;
  const root = from.getRootNode();
  const scope = root instanceof Document || root instanceof ShadowRoot ? root : from.ownerDocument;
  const element = scope?.getElementById(region);
  return element instanceof HTMLElement ? regions.get(element) : undefined;
}
