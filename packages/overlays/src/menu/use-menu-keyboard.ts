import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { nextMenuIndex, typeaheadIndex } from "../shared/menu-keys.js";

const itemSelector = "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']";

/** The menu's items in order, with their disabled state and labels. */
export function menuItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>(itemSelector));
}

function isDisabled(item: HTMLElement): boolean {
  return item.getAttribute("aria-disabled") === "true";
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
  const buffer = useRef({ query: "", at: 0 });
  return (event) => {
    const menu = event.currentTarget;
    const items = menuItems(menu);
    const current = items.findIndex((item) => item === document.activeElement);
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
        close();
        return;
      default:
        break;
    }
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || event.key === " ") return;
    const now = event.timeStamp;
    const state = buffer.current;
    state.query = now - state.at > 500 ? event.key : state.query + event.key;
    state.at = now;
    move(
      typeaheadIndex(
        items.map((item) => item.textContent),
        disabled,
        current,
        state.query,
      ),
    );
  };
}
