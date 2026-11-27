import { Icon, focusMenuEdge, useMenuKeyboard } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion } from "@nmnmcc/metro-motion";
import { useEffect, useId, useRef } from "react";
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

  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    return bindPopoverMotion(element, {
      play: (open) => startPopoverMotion(element, open, { from: edge === "top" ? "0 -0.75rem" : "0 0.75rem" }),
      onToggle(open) {
        if (open) focusMenuEdge(element, "first");
      },
    });
  }, [edge]);

  const close = (): void => {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  };
  const onKeyDown = useMenuKeyboard(() => {
    close();
    button.current?.focus();
  });

  const style: MetroStyle = { "--metro-anchor": anchor };
  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={`${id}-menu`}
        aria-haspopup="menu"
        aria-label={label}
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
        onKeyDown={onKeyDown}
      >
        <CommandContext
          value={{
            mode: "menu",
            compact: false,
            invoked: (keepOpen) => {
              close();
              if (keepOpen) button.current?.focus();
              else invoked(false);
            },
          }}
        >
          {children}
        </CommandContext>
      </div>
    </>
  );
}
