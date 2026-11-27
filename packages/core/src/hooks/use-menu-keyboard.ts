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

/** Focuses the first (or last) enabled item; returns whether an item took focus. */
export function focusMenuEdge(menu: HTMLElement, edge: "first" | "last"): boolean {
  const items = menuItems(menu);
  const index = nextMenuIndex(items.map(isDisabled), -1, edge === "first" ? "Home" : "End");
  const item = items[index];
  if (!item) return false;
  item.focus({ preventScroll: true });
  return true;
}

/**
 * Keyboard support for a vertical menu (WAI-ARIA menu pattern): arrows move with wrap-around, Home and End jump,
 * printable characters type ahead, Esc and Tab close the menu. Enter and Space activate the focused item natively.
 */
export function useMenuKeyboard(close: () => void): (event: KeyboardEvent<HTMLElement>) => void {
  const [typeahead] = useState(() => createTypeahead(500));
  return (event) => {
    const menu = event.currentTarget;
    const items = menuItems(menu);
    const current = items.findIndex((item) => item === menu.ownerDocument.activeElement);
    const disabled = items.map(isDisabled);
    const move = (index: number): void => {
      if (index < 0) return;
      event.preventDefault();
      items[index]?.focus({ preventScroll: true });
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
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        typeahead.reset();
        close();
        return;
      default:
        break;
    }
    if (!isTypeaheadKey(event.nativeEvent) || (event.key === " " && !typeahead.active())) return;
    const enabled = items.filter((item) => !isDisabled(item));
    const focused = items[current];
    const match = typeahead(event.key, enabled.map(labelOf), focused ? enabled.indexOf(focused) : -1);
    const item = enabled[match];
    if (item) move(items.indexOf(item));
  };
}
