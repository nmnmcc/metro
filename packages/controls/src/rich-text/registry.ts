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
  readonly maxLines: number;
  report(state: OverflowState): void;
}

const regions = new Map<HTMLElement, OverflowRegion>();
const listeners = new Set<() => void>();

/** Tells every `RichText` to re-resolve its regions (a region mounted or unmounted). */
function regionsChanged(): void {
  for (const listener of listeners) listener();
}

/** Registers a mounted `RichTextOverflow`. Returns the unregister function. */
export function registerRegion(region: OverflowRegion): () => void {
  regions.set(region.root, region);
  regionsChanged();
  return () => {
    if (regions.get(region.root) === region) regions.delete(region.root);
    regionsChanged();
  };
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
