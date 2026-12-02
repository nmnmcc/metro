import { Icon, classes, useControllableState } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { useContext } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

import { CommandContext } from "./command-context.js";
import type { CommandHost } from "./command-context.js";

/** A command icon: a Metro icon name or any element (an SVG, an image). */
export type CommandIcon = IconName | ReactElement;

interface CommandBaseProps extends Omit<ComponentPropsWithRef<"button">, "children" | "onClick"> {
  /** Accessible name and visible label. Phone bars show it in lowercase. */
  label: string;
  /** Hides the label and narrows the button. The default is the bar's setting. */
  compact?: boolean;
  /** Keeps a light-dismiss bar open after the command runs (Select all and similar commands). */
  keepOpen?: boolean;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

/** Props of `AppBarButton`. */
export interface AppBarButtonProps extends CommandBaseProps {
  /** Glyph drawn inside the round outline. */
  icon: CommandIcon;
  /** Renders a link (navigation commands in a top bar). */
  href?: string;
}

/** Props of `AppBarToggleButton`. */
export interface AppBarToggleButtonProps extends CommandBaseProps {
  /** Glyph drawn inside the round outline; the outline fills while the command is on. */
  icon: CommandIcon;
  /** Whether the command is on. */
  checked?: boolean;
  /** Initial state when `checked` is not controlled. The default is `false`. */
  defaultChecked?: boolean;
  /** Called with the next state when the user toggles the command. */
  onCheckedChange?: (checked: boolean) => void;
}

function glyph(icon: CommandIcon): ReactElement {
  return typeof icon === "string" ? <Icon name={icon} /> : icon;
}

/** What `renderCommand` needs to draw a command in its host's mode. */
export interface RenderOptions {
  host: CommandHost;
  label: string;
  icon: CommandIcon | undefined;
  compact: boolean | undefined;
  disabled: boolean | undefined;
  keepOpen: boolean;
  checked: boolean | undefined;
  href: string | undefined;
  className: string | undefined;
  activate: (event: MouseEvent<HTMLElement>) => void;
  rest: Omit<ComponentPropsWithRef<"button">, "children" | "onClick">;
}

/** Global attributes a link command keeps from its props. Button-only attributes and handlers stay off the link. */
const linkGlobals = new Set(["id", "title", "lang", "dir", "translate", "hidden", "style", "accessKey", "role"]);

/** Whether a command is unavailable through its native or ARIA state. */
export function commandUnavailable(rest: RenderOptions["rest"], disabled: boolean | undefined): boolean {
  return disabled === true || rest["aria-disabled"] === true || rest["aria-disabled"] === "true";
}

/** The attributes of a link command. Disabled links keep their role but have no navigation target. */
export function linkAttributes(
  rest: RenderOptions["rest"],
  href: string,
  disabled: boolean | undefined,
): Readonly<Record<string, unknown>> {
  const globals = Object.fromEntries(
    Object.entries(rest).filter(([key]) => key.startsWith("aria-") || key.startsWith("data-") || linkGlobals.has(key)),
  );
  const unavailable = commandUnavailable(rest, disabled);
  return {
    ...globals,
    href: unavailable ? undefined : href,
    role: rest.role ?? (unavailable ? "link" : undefined),
    "aria-disabled": disabled ? true : rest["aria-disabled"],
    tabIndex: disabled ? -1 : (rest.tabIndex ?? (unavailable ? 0 : undefined)),
  };
}

/** Draws a command for its host: a bar button, a menu item, a phone item or a measuring copy. */
export function renderCommand({
  host,
  label,
  icon,
  compact,
  disabled,
  keepOpen,
  checked,
  href,
  className,
  activate,
  rest,
}: RenderOptions): ReactElement {
  const toggle = checked !== undefined;
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    if (commandUnavailable(rest, disabled)) {
      event.preventDefault();
      return;
    }
    activate(event);
    // Native popover invokers need their visible trigger when the browser performs the click's default action.
    if (href === undefined && rest.popoverTarget) return;
    // A button command can cancel closing with `preventDefault()`. A link command still ran when a client-side
    // router prevented the browser's navigation to handle it, so it always closes the bar.
    if (href !== undefined || !event.defaultPrevented) host.invoked(keepOpen);
  };
  const linkAttrs = href === undefined ? undefined : linkAttributes(rest, href, disabled);
  if (host.mode === "menu") {
    const shared = {
      className: classes("metro-target", "metro-app-bar-menu-item", className),
      tabIndex: -1,
      onClick,
    };
    const content = (
      <>
        <span className="metro-app-bar-menu-check" aria-hidden="true">
          {checked && <Icon name="check" />}
        </span>
        <span>{label}</span>
      </>
    );
    return href === undefined ? (
      <button
        {...rest}
        {...shared}
        type="button"
        role={toggle ? "menuitemcheckbox" : "menuitem"}
        aria-checked={toggle ? checked : undefined}
        disabled={disabled}
      >
        {content}
      </button>
    ) : (
      <a {...linkAttrs} {...shared} role="menuitem">
        {content}
      </a>
    );
  }
  if (host.mode === "phone-menu" || icon === undefined) {
    const itemClass = classes("metro-target", "metro-app-bar-phone-item", className);
    if (host.mode === "measure") {
      return (
        <span className={itemClass} hidden={rest.hidden} style={{ ...rest.style, anchorName: "none" }}>
          {label}
        </span>
      );
    }
    const shared = { className: itemClass, onClick };
    return href === undefined ? (
      <button {...rest} {...shared} type="button" aria-pressed={toggle ? checked : undefined} disabled={disabled}>
        {label}
      </button>
    ) : (
      <a {...shared} {...linkAttrs}>
        {label}
      </a>
    );
  }
  const isCompact = host.mode === "phone" ? false : (compact ?? host.compact);
  const inner = (
    <>
      <span className="metro-app-bar-button-glyph" aria-hidden="true">
        {glyph(icon)}
      </span>
      <span className="metro-app-bar-button-label">{label}</span>
    </>
  );
  const shared = {
    "data-compact": isCompact || undefined,
    className: classes("metro-target", "metro-app-bar-button", className),
  };
  if (host.mode === "measure") {
    return (
      <span {...shared} hidden={rest.hidden} style={{ ...rest.style, anchorName: "none" }}>
        {inner}
      </span>
    );
  }
  if (href !== undefined) {
    return (
      <a {...shared} {...linkAttrs} onClick={onClick}>
        {inner}
      </a>
    );
  }
  return (
    <button
      {...rest}
      {...shared}
      type="button"
      aria-pressed={toggle ? checked : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {inner}
    </button>
  );
}

/**
 * An app bar command: an icon in a round outline above a short label. In the "…" menu it becomes a text item; on
 * phones the label shows in lowercase while the bar is expanded. Runs `onClick`, then closes a light-dismiss bar
 * unless `keepOpen` is set.
 */
export function AppBarButton({
  icon,
  label,
  compact,
  keepOpen = false,
  href,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarButtonProps): ReactElement {
  return renderCommand({
    host: useContext(CommandContext),
    label,
    icon,
    compact,
    disabled,
    keepOpen,
    checked: undefined,
    href,
    className,
    activate: (event) => onClick?.(event),
    rest,
  });
}

/**
 * An app bar command with an on/off state. On fills the icon circle; exposed as `aria-pressed` in the bar and
 * `menuitemcheckbox` in the "…" menu. Keeps the bar open by default so several toggles can be set.
 */
export function AppBarToggleButton({
  icon,
  label,
  compact,
  keepOpen = true,
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarToggleButtonProps): ReactElement {
  const [on, setOn] = useControllableState({ value: checked, defaultValue: defaultChecked, onChange: onCheckedChange });
  return renderCommand({
    host: useContext(CommandContext),
    label,
    icon,
    compact,
    disabled,
    keepOpen,
    checked: on,
    href: undefined,
    className,
    activate: (event) => {
      onClick?.(event);
      if (!event.defaultPrevented) setOn(!on);
    },
    rest,
  });
}

/** Props of `AppBarSeparator`. */
export interface AppBarSeparatorProps extends ComponentPropsWithRef<"hr"> {}

/** A rule between groups of commands: vertical in the bar, horizontal in the "…" menu, absent on phones. */
export function AppBarSeparator({ className, ...props }: AppBarSeparatorProps): ReactElement | null {
  const host = useContext(CommandContext);
  if (host.mode === "phone" || host.mode === "phone-menu") return null;
  if (host.mode === "measure") {
    return <span className={classes("metro-app-bar-separator", className)} hidden={props.hidden} style={props.style} />;
  }
  return (
    <hr
      {...props}
      aria-orientation={host.mode === "menu" ? "horizontal" : "vertical"}
      className={classes("metro-app-bar-separator", className)}
    />
  );
}

/** Props of `AppBarMenuItem`. */
export interface AppBarMenuItemProps extends Omit<CommandBaseProps, "compact"> {
  /** Renders a link instead of a button. */
  href?: string;
}

/**
 * A text-only command that always lives in the bar's "…" menu (shown in lowercase on phones). Use it for
 * less frequent commands such as settings or "about".
 */
export function AppBarMenuItem({
  label,
  keepOpen = false,
  href,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarMenuItemProps): ReactElement {
  const host = useContext(CommandContext);
  return renderCommand({
    host: host.mode === "bar" || host.mode === "phone" ? { ...host, mode: "phone-menu" } : host,
    label,
    icon: undefined,
    compact: undefined,
    disabled,
    keepOpen,
    checked: undefined,
    href,
    className,
    activate: (event) => onClick?.(event),
    rest,
  });
}
