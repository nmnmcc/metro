import { MetroPortal, MetroPortalScope, classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { useId, useMemo } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { anchorName, domId, focusInside } from "../shared/dom.js";
import type { Placement } from "../shared/placement.js";
import type { PopoverTriggerProps } from "../shared/trigger.js";
import { usePopoverState } from "../shared/use-popover.js";

/** Anchored placements plus `full`, which centers the flyout in the window. */
export type FlyoutPlacement = Placement | "full";

export interface FlyoutProps extends Omit<ComponentPropsWithRef<"dialog">, "title" | "children" | "popover" | "open"> {
  /** Renders the element that opens the flyout and anchors it. Spread the props on a `<button>`. */
  trigger?: ((props: PopoverTriggerProps) => ReactNode) | undefined;
  /** Optional heading; it names the flyout for assistive technology. Without it, pass `aria-label`. */
  title?: ReactNode;
  /** Side of the trigger the flyout opens on. Defaults to `top`; flips when there is no room. */
  placement?: FlyoutPlacement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Content, or a function that receives `close` for one-shot commands such as a confirmation button. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/**
 * Metro flyout: a non-modal surface anchored to the element that opened it, for options, more information,
 * short input or a confirmation the user just asked for (METRO.md §5, §6.2). Tapping or clicking outside and Esc close
 * it; focus moves into it on open and returns to the trigger on close.
 */
export function Flyout({
  trigger,
  title,
  placement = "top",
  open,
  defaultOpen,
  onOpenChange,
  children,
  id,
  ref,
  className,
  style,
  onKeyDown,
  ...props
}: FlyoutProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const flyoutId = id ?? domId(reactId, "flyout");
  const triggerId = domId(reactId, "trigger");
  const titleId = domId(reactId, "title");
  const anchor = anchorName(reactId);
  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    onShow: (element) => {
      const active = element.ownerDocument.activeElement;
      if (active === element || !element.contains(active)) focusInside(element);
    },
    source: (element) => element.ownerDocument.getElementById(triggerId) ?? undefined,
  });
  const close = (): void => popover.setOpen(false);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref), [ref, popover.ref]);

  return (
    <>
      {trigger?.({
        id: triggerId,
        popoverTarget: flyoutId,
        "aria-haspopup": "dialog",
        "aria-expanded": popover.open,
        "aria-controls": flyoutId,
        style: { anchorName: anchor },
      })}
      <MetroPortal>
        <dialog
          aria-labelledby={title ? titleId : undefined}
          tabIndex={-1}
          {...props}
          ref={mergedRef}
          id={flyoutId}
          popover="auto"
          data-placement={placement}
          data-platform={platform}
          className={classes("metro-popup", "metro-flyout", className)}
          style={{ positionAnchor: anchor, ...style }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.defaultPrevented || event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            close();
          }}
        >
          {title && (
            <h2 id={titleId} className="metro-flyout-title">
              {title}
            </h2>
          )}
          <MetroPortalScope>{typeof children === "function" ? children(close) : children}</MetroPortalScope>
        </dialog>
      </MetroPortal>
    </>
  );
}
