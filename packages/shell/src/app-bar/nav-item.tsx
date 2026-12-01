import { classes } from "@nmnmcc/metro-core";
import { useContext } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

import { CommandContext } from "./command-context.js";
import { linkAttributes, renderCommand } from "./commands.js";

/** Props of `AppBarNavItem`. */
export interface AppBarNavItemProps extends Omit<ComponentPropsWithRef<"button">, "children" | "onClick"> {
  /** Accessible name and the label on the tile. */
  label: string;
  /**
   * Picture that fills the tile, such as an `<img alt="">`. Without one the tile shows the accent color, or a shade
   * of it on an accent bar (`<AppBar appearance="accent">`).
   */
  image?: ReactNode;
  /** Renders a link to the page. */
  href?: string;
  /** Marks the page the user is on (`aria-current="page"`). */
  current?: boolean;
  /** Runs before the bar closes. A client-side router can call `preventDefault()` and navigate itself. */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * A picture tile with a text label for a top navigation bar: one per hub, section or peer page. The tile for the
 * current page is outlined. In the "…" menu and on phones it becomes a text item. Choosing it closes the bars.
 */
export function AppBarNavItem({
  label,
  image,
  href,
  current = false,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarNavItemProps): ReactElement {
  const host = useContext(CommandContext);
  const aria = { ...rest, "aria-current": current ? ("page" as const) : rest["aria-current"] };
  if (host.mode !== "bar" && host.mode !== "measure") {
    return renderCommand({
      host,
      label,
      icon: undefined,
      compact: undefined,
      disabled,
      keepOpen: false,
      checked: undefined,
      href,
      className,
      activate: (event) => onClick?.(event),
      rest: aria,
    });
  }
  const content = (
    <>
      <span className="metro-app-bar-nav-item-image" aria-hidden="true">
        {image}
      </span>
      <span className="metro-app-bar-nav-item-label">{label}</span>
    </>
  );
  const shared = { className: classes("metro-target", "metro-app-bar-nav-item", className) };
  if (host.mode === "measure") return <span {...shared}>{content}</span>;
  const run = (event: MouseEvent<HTMLElement>): void => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    if (href !== undefined || !event.defaultPrevented) host.invoked(false);
  };
  if (href !== undefined) {
    return (
      <a
        {...linkAttributes(aria)}
        {...shared}
        href={href}
        aria-disabled={disabled ? true : undefined}
        tabIndex={disabled ? -1 : rest.tabIndex}
        onClick={run}
      >
        {content}
      </a>
    );
  }
  return (
    <button {...aria} {...shared} type="button" disabled={disabled} onClick={run}>
      {content}
    </button>
  );
}
