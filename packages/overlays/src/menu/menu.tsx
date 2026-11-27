import { MetroPortal, classes, mergeRefs, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { useCallback, useId, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";
import { anchorName, domId } from "../shared/dom.js";
import type { Placement } from "../shared/placement.js";
import { LightSurface } from "../shared/theme-scope.js";
import type { PopoverTriggerProps } from "../shared/trigger.js";
import { usePopoverState } from "../shared/use-popover.js";
import { MenuContext } from "./menu-context.js";
import { focusMenuEdge, useMenuKeyboard } from "./use-menu-keyboard.js";

export interface MenuProps extends Omit<ComponentPropsWithRef<"div">, "children" | "popover" | "role"> {
  /** Renders the button that opens the menu and anchors it. Spread the props on a `<button>`. */
  trigger: (props: PopoverTriggerProps) => ReactNode;
  /** Side of the trigger the menu opens on. Defaults to `top`; flips when there is no room. */
  placement?: Placement | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** `MenuItem`, `MenuCheckboxItem` and `MenuSeparator` elements. */
  children: ReactNode;
}

/**
 * Metro menu: a light-dismiss list of commands anchored to the button that opened it, used when related commands
 * do not fit on the canvas or app bar (for example "Sort"). Activating an item runs it and closes the menu.
 * Keyboard: arrows (wrapping), Home, End, type-ahead, Enter or Space to activate, Esc or Tab to close; focus returns
 * to the trigger. Desktop menus are white with a 2px black border in both themes.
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
  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    onShow: (element) => {
      if (!focusMenuEdge(element, edge.current)) element.focus({ preventScroll: true });
      edge.current = "first";
    },
  });
  const { setOpen } = popover;
  const close = useCallback(() => setOpen(false), [setOpen]);
  const keyboard = useMenuKeyboard(close);
  const mergedRef = useMemo(() => mergeRefs(ref, popover.ref), [ref, popover.ref]);
  const context = useMemo(() => ({ close }), [close]);

  const openFromKeyboard = useEvent((event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    edge.current = event.key === "ArrowUp" ? "last" : "first";
    if (popover.open && popover.element) focusMenuEdge(popover.element, edge.current);
    else setOpen(true);
  });

  return (
    <>
      {trigger({
        id: triggerId,
        popoverTarget: menuId,
        "aria-haspopup": "menu",
        "aria-expanded": popover.open,
        "aria-controls": menuId,
        style: { anchorName: anchor },
        onKeyDown: openFromKeyboard,
      })}
      <MetroPortal>
        <LightSurface enabled={platform === "desktop"}>
          <div
            aria-labelledby={triggerId}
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
              if (!event.defaultPrevented) keyboard(event);
            }}
          >
            <MenuContext value={context}>{children}</MenuContext>
          </div>
        </LightSurface>
      </MetroPortal>
    </>
  );
}
