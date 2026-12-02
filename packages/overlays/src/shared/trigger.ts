import { cloneElement, isValidElement } from "react";
import type { CSSProperties, KeyboardEvent, ReactElement, ReactNode } from "react";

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

/**
 * A trigger for an overlay: an element that receives the trigger props, or a function that renders one from them.
 * Pass an element, such as `<Button>Sort</Button>`, to keep the trigger inline without a nested component.
 */
export type OverlayTrigger<Props> = ReactElement | ((props: Props) => ReactNode);

type Handler = (...args: never[]) => unknown;

const isHandler = (key: string, value: unknown): value is Handler =>
  /^on[A-Z]/u.test(key) && typeof value === "function";

const isStyle = (value: unknown): value is CSSProperties => typeof value === "object" && value !== null;

function eventPrevented(event: unknown): boolean {
  return typeof event === "object" && event !== null && "defaultPrevented" in event && event.defaultPrevented === true;
}

/**
 * Renders a trigger. A function receives the props. An element is cloned with them, preserving other CSS anchors
 * and accessible descriptions. The element's own handlers can prevent the overlay's default behavior.
 */
export function renderTrigger<Props extends object>(
  trigger: OverlayTrigger<Props> | undefined,
  props: Props,
): ReactNode {
  if (trigger === undefined) return null;
  if (typeof trigger === "function") return trigger(props);
  if (!isValidElement<Record<string, unknown>>(trigger)) return trigger;
  const own = trigger.props;
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    const mine = own[key];
    if (key === "style" && isStyle(value)) {
      const ownStyle = isStyle(mine) ? mine : undefined;
      const style = { ...ownStyle, ...value };
      if (ownStyle?.anchorName && ownStyle.anchorName !== "none" && value.anchorName) {
        style.anchorName = [...new Set([...ownStyle.anchorName.split(/\s*,\s*/u), value.anchorName])].join(", ");
      }
      merged[key] = style;
    } else if (key === "aria-describedby" && typeof mine === "string" && typeof value === "string") {
      merged[key] = [...new Set(`${mine} ${value}`.trim().split(/\s+/u))].join(" ");
    } else if (isHandler(key, value) && isHandler(key, mine)) {
      merged[key] = (...args: never[]): void => {
        mine(...args);
        if (!eventPrevented(args[0])) value(...args);
      };
    } else {
      merged[key] = value;
    }
  }
  return cloneElement(trigger, merged);
}
