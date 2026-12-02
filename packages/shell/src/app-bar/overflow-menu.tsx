import { Icon, focusMenuEdge, useMenuKeyboard } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion } from "@nmnmcc/metro-motion";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { CommandContext } from "./command-context.js";

export interface OverflowMenuProps {
  label: string;
  edge: "top" | "bottom";
  compact: boolean;
  /** Runs after a menu command: closes the bar unless the command keeps it open. */
  invoked: (keepOpen: boolean) => void;
  children: ReactNode;
}

/**
 * The bar's "…" button and its menu of commands that did not fit, then the menu-only items. The menu is an
 * auto popover (light dismiss, Escape) anchored to the button with CSS anchor positioning, opening away from
 * the bar's edge and aligned to the button's end edge; arrow keys move between items.
 */
export function OverflowMenu({ label, edge, compact, invoked, children }: OverflowMenuProps): ReactElement {
  const id = useId();
  const anchor = `--metro-more-${id.replaceAll(/[^a-zA-Z0-9-]/gu, "")}`;
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const focusEdge = useRef<"first" | "last">("first");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    let focusOpeningItem: (() => void) | undefined;
    const unbind = bindPopoverMotion(element, {
      play(open) {
        focusOpeningItem = undefined;
        if (open) {
          const to = focusEdge.current;
          focusEdge.current = "first";
          const focus = (): void => {
            if (focusOpeningItem !== focus || !element.isConnected || !element.matches(":popover-open")) return;
            focusOpeningItem = undefined;
            if (!focusMenuEdge(element, to)) element.focus({ preventScroll: true });
          };
          focusOpeningItem = focus;
          queueMicrotask(focus);
        }
        // Metro popups slide 50 px in from the bar's edge.
        return startPopoverMotion(element, open, { from: edge === "top" ? "0 -3.125rem" : "0 3.125rem" });
      },
      onToggle(open) {
        setExpanded(open);
        if (open) focusOpeningItem?.();
      },
    });
    return () => {
      focusOpeningItem = undefined;
      unbind();
    };
  }, [edge]);

  const close = (): void => {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  };
  const keyboard = useMenuKeyboard(
    () => {
      close();
      button.current?.focus({ preventScroll: true });
    },
    () => button.current,
    menu,
  );

  const style: MetroStyle = { "--metro-anchor": anchor };
  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={`${id}-menu`}
        aria-haspopup="menu"
        aria-expanded={expanded}
        aria-controls={`${id}-menu`}
        aria-label={label}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const to = event.key === "ArrowDown" ? "first" : "last";
          if (menu.current?.matches(":popover-open")) {
            focusMenuEdge(menu.current, to);
            return;
          }
          focusEdge.current = to;
          event.currentTarget.click();
        }}
        data-compact={compact || undefined}
        style={style}
        className="metro-target metro-app-bar-button metro-app-bar-more"
      >
        <span className="metro-app-bar-button-glyph">
          <Icon name="more" />
        </span>
        <span className="metro-app-bar-button-label" aria-hidden="true">
          {label}
        </span>
      </button>
      <div
        ref={menu}
        id={`${id}-menu`}
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-label={label}
        data-edge={edge}
        style={style}
        className="metro-app-bar-menu"
        onKeyDown={keyboard}
      >
        <CommandContext
          value={{
            mode: "menu",
            compact: false,
            invoked: (keepOpen) => {
              const element = menu.current;
              const hadFocus = element?.contains(element.ownerDocument.activeElement);
              close();
              if (hadFocus) button.current?.focus({ preventScroll: true });
              if (!keepOpen) invoked(false);
            },
          }}
        >
          {children}
        </CommandContext>
      </div>
    </>
  );
}
