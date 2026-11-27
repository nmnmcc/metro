import { createTypeahead, isTypeaheadKey, labelOf } from "@ui-sdk/core";
import { useState } from "react";
import type { KeyboardEvent } from "react";
import { nextMenuIndex } from "../utils/menu-keys.js";

const itemSelector = "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']";

/** The menu's items in order, with their disabled state and labels. */
export function menuItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>(itemSelector));
}

function isDisabled(item: HTMLElement): boolean {
  return item.matches(':disabled, [aria-disabled="true"]');
}

function focusItem(menu: HTMLElement, item: HTMLElement): void {
  item.focus({ preventScroll: true });
  const height = menu.clientHeight;
  if (menu.scrollHeight <= height) return;
  const top = menu.getBoundingClientRect().top + menu.clientTop;
  const bounds = item.getBoundingClientRect();
  const delta = bounds.top < top ? bounds.top - top : Math.max(0, bounds.bottom - top - height);
  if (delta) menu.scrollBy({ top: delta, behavior: "instant" });
}

/** Focuses the first (or last) enabled item; returns whether an item took focus. */
export function focusMenuEdge(menu: HTMLElement, edge: "first" | "last"): boolean {
  const items = menuItems(menu);
  const index = nextMenuIndex(items.map(isDisabled), -1, edge === "first" ? "Home" : "End");
  const item = items[index];
  if (!item) return false;
  focusItem(menu, item);
  return true;
}

/**
 * Keyboard support for a vertical menu (WAI-ARIA menu pattern): arrows move with wrap-around, Home and End jump,
 * printable characters type ahead, Esc and Tab close the menu. Enter and Space activate the focused item natively.
 * Provide the invoker to let the browser continue tabbing from its position after closing.
 */
export function useMenuKeyboard(
  close: () => void,
  tabFrom?: (menu: HTMLElement) => HTMLElement | null | undefined,
): (event: KeyboardEvent<HTMLElement>) => void {
  const [typeahead] = useState(() => createTypeahead(500));
  return (event) => {
    if (event.defaultPrevented) return;
    const menu = event.currentTarget;
    const items = menuItems(menu);
    const current = items.findIndex((item) => item === menu.ownerDocument.activeElement);
    const disabled = items.map(isDisabled);
    const move = (index: number): void => {
      const item = items[index];
      if (!item) return;
      event.preventDefault();
      focusItem(menu, item);
    };
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
      case "Home":
      case "End":
        move(nextMenuIndex(disabled, current, event.key));
        event.preventDefault();
        return;
      case "Tab":
      case "Escape": {
        const origin = event.key === "Tab" ? tabFrom?.(menu) : undefined;
        if (origin?.isConnected) origin.focus({ preventScroll: true });
        if (!origin || menu.ownerDocument.activeElement !== origin) event.preventDefault();
        event.stopPropagation();
        typeahead.reset();
        close();
        return;
      }
      default:
        break;
    }
    if (!isTypeaheadKey(event.nativeEvent) || (event.key === " " && !typeahead.active())) return;
    if (event.key === " ") event.preventDefault();
    const enabled = items.filter((item) => !isDisabled(item));
    const focused = items[current];
    const match = typeahead(event.key, enabled.map(labelOf), focused ? enabled.indexOf(focused) : -1);
    const item = enabled[match];
    if (item) move(items.indexOf(item));
  };
}
