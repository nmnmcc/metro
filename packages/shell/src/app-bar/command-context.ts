import { createContext } from "react";
import type { Context } from "react";

/**
 * How a command renders in its bar:
 * - `bar`: desktop bar button (round icon above a label, 100 px wide; 60 px without the label when compact).
 * - `phone`: phone bar button (round icon; its lowercase label shows while the bar is expanded).
 * - `menu`: an item of the desktop "…" menu.
 * - `phone-menu`: a lowercase text item of the expanded phone bar.
 * - `measure`: an inert copy used to measure the command for overflow.
 */
export type CommandMode = "bar" | "phone" | "menu" | "phone-menu" | "measure";

export interface CommandHost {
  readonly mode: CommandMode;
  readonly compact: boolean;
  /** Runs after a command runs; closes the menu and a light-dismiss bar unless the command keeps it open. */
  readonly invoked: (keepOpen: boolean) => void;
}

export const CommandContext: Context<CommandHost> = createContext<CommandHost>({
  mode: "bar",
  compact: false,
  invoked: () => {},
});

/** The open state that app bars in an `AppBarGroup` share. */
export interface AppBarGroupState {
  /** Whether the bars in the group are open. */
  readonly open: boolean;
  /** Opens or closes every bar in the group. */
  readonly setOpen: (open: boolean) => void;
}

export interface AppBarGroupContextValue extends AppBarGroupState {
  readonly getOpener: () => HTMLElement | null | undefined;
  readonly rememberOpener: (opener: HTMLElement | null) => void;
}

/** The enclosing `AppBarGroup`, or `null`. */
export const AppBarGroupContext: Context<AppBarGroupContextValue | null> =
  createContext<AppBarGroupContextValue | null>(null);
