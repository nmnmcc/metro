import type { ScreenRect } from "../shared/dom.js";

export interface PhoneMenuInput {
  /** The visible app window (viewport coordinates). */
  readonly screen: ScreenRect;
  /** Height of the menu, including its edges. */
  readonly menuHeight: number;
  /** The element the menu belongs to; the menu avoids covering it. */
  readonly owner?: ScreenRect | undefined;
  /** Where the finger pressed, if the menu was opened by press-and-hold. */
  readonly point?: { readonly x: number; readonly y: number } | undefined;
  /** Menu width in landscape: 480 phone pixels. */
  readonly landscapeWidth: number;
}

export interface PhoneMenuFrame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  /** In landscape the menu fills the window height. */
  readonly minHeight: number;
  /** `true` when the menu sits above the owner (portrait) or on the start half (landscape); it unfolds toward it. */
  readonly reversed: boolean;
}

export function phoneMenuWidth({ width, height }: PhoneMenuInput["screen"], landscapeWidth: number): number {
  return width > height ? Math.min(landscapeWidth, width) : width;
}

/**
 * Places the phone context menu. Portrait: full window width, directly below the owner when it fits, else directly
 * above it, else at the finger, else pinned to a window edge. Landscape: a full-height column 480 phone pixels wide
 * on the half away from the finger.
 */
export function placePhoneMenu({ screen, menuHeight, owner, point, landscapeWidth }: PhoneMenuInput): PhoneMenuFrame {
  const width = phoneMenuWidth(screen, landscapeWidth);
  if (screen.width > screen.height) {
    const anchorX = point?.x ?? (owner ? owner.left + owner.width / 2 : screen.left);
    const anchorOnRight = anchorX > screen.left + screen.width / 2;
    return {
      left: anchorOnRight ? screen.left : screen.left + screen.width - width,
      top: screen.top,
      width,
      minHeight: screen.height,
      reversed: anchorOnRight,
    };
  }
  const bottom = screen.top + screen.height;
  const lowestTop = bottom - menuHeight;
  const highestBottom = screen.top + menuHeight;
  const region = owner ?? (point ? { top: point.y, height: 0 } : undefined);
  const frame = (top: number, reversed: boolean): PhoneMenuFrame => ({
    left: screen.left,
    top: Math.max(screen.top, Math.min(top, lowestTop)),
    width,
    minHeight: 0,
    reversed,
  });

  if (screen.height > menuHeight && region) {
    if (region.top + region.height <= lowestTop) return frame(region.top + region.height, false);
    if (region.top >= highestBottom) return frame(region.top - menuHeight, true);
    if (point) {
      if (point.y <= lowestTop) return frame(point.y, false);
      if (point.y >= highestBottom) return frame(point.y - menuHeight, true);
    }
  }
  return lowestTop <= screen.top ? frame(screen.top, false) : frame(lowestTop, true);
}
