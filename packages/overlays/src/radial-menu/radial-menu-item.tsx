import { Children, Fragment, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import type { RadialMenuItemData } from "./geometry.js";

export interface RadialMenuItemProps extends Omit<RadialMenuItemData, "items"> {
  /** `RadialMenuItem` and `RadialMenuSpacer` elements: the wedge's own ring, clockwise from the top. */
  children?: ReactNode;
}

/**
 * One wedge of a `RadialMenu`. Nest more items inside it to give the wedge its own ring; with `onSelect` too, the
 * wedge runs its command and a rim arrow opens the ring. It renders nothing by itself: the menu draws it.
 */
export function RadialMenuItem(_props: RadialMenuItemProps): ReactElement | null {
  return null;
}

/** An empty slot in a `RadialMenu` ring, to keep related wedges in their places. */
export function RadialMenuSpacer(): ReactElement | null {
  return null;
}

/** Reads `RadialMenuItem` and `RadialMenuSpacer` elements, also inside fragments, into ring slots. */
export function itemsFromChildren(children: ReactNode): (RadialMenuItemData | null)[] {
  const slots: (RadialMenuItemData | null)[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement<RadialMenuItemProps>(child)) continue;
    if (child.type === Fragment) {
      slots.push(...itemsFromChildren(child.props.children));
    } else if (child.type === RadialMenuSpacer) {
      slots.push(null);
    } else if (child.type === RadialMenuItem) {
      const { children: nested, ...item } = child.props;
      const items = nested === undefined ? undefined : itemsFromChildren(nested);
      slots.push(items && items.length > 0 ? { ...item, items } : item);
    }
  }
  return slots;
}
