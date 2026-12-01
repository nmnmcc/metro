import { Icon, useMetroDirection } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import type { ReactElement, ReactNode } from "react";

import type { ItemGroup } from "../shared/types.js";

export interface GroupHeaderProps<T> {
  group: ItemGroup<T>;
  style?: MetroStyle | undefined;
  tabbable: boolean;
  /** The pinned copy of a header (hidden from assistive technology). */
  sticky?: boolean | undefined;
  onClick?: ((group: ItemGroup<T>) => void) | undefined;
  onFocus?: (() => void) | undefined;
  onNavigate?: ((direction: "next" | "previous" | "items") => void) | undefined;
  children: ReactNode;
}

/**
 * GridView group header: a section title in Light type. With `onClick` it is a button with a chevron that opens
 * the full section; the arrow keys move between headers and down into the group's items.
 */
export function GroupHeader<T>({
  group,
  style,
  tabbable,
  sticky = false,
  onClick,
  onFocus,
  onNavigate,
  children,
}: GroupHeaderProps<T>): ReactElement {
  const tilt = useTilt<HTMLButtonElement>({ disabled: !onClick });
  const rtl = useMetroDirection() === "rtl";
  if (!onClick)
    return (
      <div
        className="metro-grid-view-header"
        style={style}
        data-metro-anchor={sticky ? undefined : group.key}
        aria-hidden="true"
      >
        <span className="metro-grid-view-header-text">{children}</span>
      </div>
    );
  return (
    <button
      ref={tilt}
      type="button"
      className="metro-grid-view-header"
      style={style}
      data-group={sticky ? undefined : group.key}
      data-metro-anchor={sticky ? undefined : group.key}
      tabIndex={tabbable ? 0 : -1}
      onClick={() => onClick(group)}
      onFocus={onFocus}
      onKeyDown={(event) => {
        if (!onNavigate) return;
        const next = rtl ? "ArrowLeft" : "ArrowRight";
        const previous = rtl ? "ArrowRight" : "ArrowLeft";
        if (event.key === next || event.key === previous || event.key === "ArrowDown") {
          event.preventDefault();
          event.stopPropagation();
          onNavigate(event.key === "ArrowDown" ? "items" : event.key === next ? "next" : "previous");
        }
      }}
    >
      <span className="metro-grid-view-header-text">{children}</span>
      <Icon name="next" />
    </button>
  );
}
