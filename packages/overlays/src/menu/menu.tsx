import { focusMenuEdge, useMenuKeyboard, classes, mergeRefs, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { useCallback, useId, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";

import { anchorName, domId } from "../shared/dom.js";
import type { Placement } from "../shared/placement.js";
import { PopupPortal } from "../shared/popup-portal.js";
import { renderTrigger } from "../shared/trigger.js";
import type { OverlayTrigger, PopoverTriggerProps } from "../shared/trigger.js";
import { usePopoverState } from "../shared/use-popover.js";
import { MenuContext } from "./menu-context.js";

export interface MenuProps extends Omit<ComponentPropsWithRef<"div">, "children" | "popover" | "role"> {
  /**
   * The button that opens the menu and anchors it: a `<button>` element that receives the trigger props, or a
   * function that renders one from them.
   */
  trigger: OverlayTrigger<PopoverTriggerProps>;
  /** Side of the trigger the menu opens on. The default is `top`; flips when there is no room. */
  placement?: Placement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** `MenuItem`, `MenuCheckboxItem` and `MenuSeparator` elements. */
  children: ReactNode;
}

/**
 * Use this list for related commands that do not fit on the app bar or canvas, such as Sort. It opens by its
 * button and closes on an outside action. Picking an item runs it and closes the list. Arrow keys wrap, Home and
 * End go to the ends, and typing finds an item. Enter or Space runs it. Esc returns focus to the trigger. Tab
 * closes the menu and moves on through the page.
 */
export function Menu({
  trigger,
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
}: MenuProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const menuId = id ?? domId(reactId, "menu");
  const triggerId = domId(reactId, "trigger");
  const anchor = anchorName(reactId);
  const edge = useRef<"first" | "last">("first");
  const source = (element: HTMLElement): HTMLElement | undefined =>
    element.ownerDocument.getElementById(triggerId) ?? undefined;
  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    source,
    onShow: (element) => {
      if (!focusMenuEdge(element, edge.current)) element.focus({ preventScroll: true });
      edge.current = "first";
    },
  });
  const { setOpen } = popover;
  const close = useCallback(() => setOpen(false), [setOpen]);
  const keyboard = useMenuKeyboard(close, source, popover.element);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref), [ref, popover.ref]);
  const context = useMemo(() => ({ close }), [close]);

  const openFromKeyboard = useEvent((event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const nextEdge = event.key === "ArrowUp" ? "last" : "first";
    if (popover.element?.matches(":popover-open")) {
      focusMenuEdge(popover.element, nextEdge);
    } else {
      edge.current = nextEdge;
      setOpen(true);
    }
  });

  return (
    <>
      {renderTrigger(trigger, {
        id: triggerId,
        popoverTarget: menuId,
        "aria-haspopup": "menu",
        "aria-expanded": popover.open,
        "aria-controls": menuId,
        style: { anchorName: anchor },
        onKeyDown: openFromKeyboard,
      })}
      <PopupPortal>
        <div
          aria-labelledby={props["aria-label"] ? undefined : triggerId}
          aria-orientation="vertical"
          tabIndex={-1}
          {...props}
          ref={mergedRef}
          id={menuId}
          role="menu"
          popover="auto"
          data-placement={placement}
          data-platform={platform}
          className={classes("metro-popup", "metro-menu", className)}
          style={{ positionAnchor: anchor, ...style }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            keyboard(event);
          }}
        >
          <MenuContext value={context}>{children}</MenuContext>
        </div>
      </PopupPortal>
    </>
  );
}
