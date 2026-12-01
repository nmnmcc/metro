import { createContext, use } from "react";
import type { Context } from "react";

export interface MenuContextValue {
  /** Closes the menu after an item was activated. */
  readonly close: () => void;
}

/** Outside a menu there is nothing to close. */
const standalone: MenuContextValue = {
  close: () => {
    // Nothing to close.
  },
};

export const MenuContext: Context<MenuContextValue | null> = createContext<MenuContextValue | null>(null);

/** The surrounding `Menu` or `ContextMenu`. Items outside one still render, but do not close anything. */
export function useMenuContext(): MenuContextValue {
  return use(MenuContext) ?? standalone;
}
