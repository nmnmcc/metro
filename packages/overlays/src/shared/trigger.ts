import type { CSSProperties, KeyboardEvent } from "react";

/** Props a trigger element receives from an anchored overlay. Spread them on a `<button>`. */
export interface PopoverTriggerProps {
  readonly id: string;
  /** Native popover invoker: toggles the overlay and makes it light-dismiss friendly. */
  readonly popoverTarget: string;
  readonly "aria-haspopup": "dialog" | "menu";
  readonly "aria-expanded": boolean;
  readonly "aria-controls": string;
  /** Names the trigger as the CSS anchor (`anchor-name`) the overlay is positioned against. */
  readonly style: CSSProperties;
  readonly onKeyDown?: ((event: KeyboardEvent<HTMLElement>) => void) | undefined;
}
