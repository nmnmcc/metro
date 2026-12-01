import { MetroPortal, MetroPortalScope, classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { useId, useMemo } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import type { OverlayAnchor } from "../shared/anchor.js";
import { useAnchor } from "../shared/anchor.js";
import { anchorName, domId, focusInside } from "../shared/dom.js";
import type { Placement } from "../shared/placement.js";
import { renderTrigger } from "../shared/trigger.js";
import type { OverlayTrigger, PopoverTriggerProps } from "../shared/trigger.js";
import { usePopoverState } from "../shared/use-popover.js";

/** Anchored placements plus `full`, which centers the flyout in the window. */
export type FlyoutPlacement = Placement | "full";

export interface FlyoutProps extends Omit<ComponentPropsWithRef<"dialog">, "title" | "children" | "popover" | "open"> {
  /**
   * The element that opens the flyout and anchors it: a `<button>` element that receives the trigger props, or a
   * function that renders one from them.
   */
  trigger?: OverlayTrigger<PopoverTriggerProps> | undefined;
  /**
   * Anchors the flyout to another element, such as a calendar cell or the point the user tapped, instead of the
   * trigger. Pass the element or a ref to it. Without a trigger, focus returns to where it was before the flyout
   * opened.
   */
  anchor?: OverlayAnchor | undefined;
  /** Optional heading; it names the flyout for assistive technology. Without it, pass `aria-label`. */
  title?: ReactNode;
  /** Side of the trigger the flyout opens on. The default is `top`; flips when there is no room. */
  placement?: FlyoutPlacement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Content, or a function that receives `close` for one-shot commands such as a confirmation button. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/**
 * Use a non-modal flyout for options, more information, short input, or confirmation of an action the user just
 * asked for. It opens beside its trigger and takes focus. Click or tap outside, or press Esc, to close it and
 * return focus to the trigger.
 */
export function Flyout({
  trigger,
  anchor: anchorTarget,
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
  useAnchor(anchorTarget, anchor, popover.open);
  const close = (): void => popover.setOpen(false);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref), [ref, popover.ref]);

  return (
    <>
      {renderTrigger(trigger, {
        id: triggerId,
        popoverTarget: flyoutId,
        "aria-haspopup": "dialog",
        "aria-expanded": popover.open,
        "aria-controls": flyoutId,
        style: anchorTarget ? {} : { anchorName: anchor },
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
